#!/usr/bin/env node
/**
 * Route probe: a local OpenAI-compatible endpoint that records who was called.
 *
 * Point a test provider's `baseURL` at this server and every request it makes
 * leaves one JSONL line with the model it asked for, so a routing test can
 * assert the provider/model that actually ran without spending real tokens.
 *
 * Usage:
 *   node tools/route-probe.mjs [--port 4719] [--log route-probe.jsonl] [--answer ok]
 *                              [--preset ok|classifier-allow|classifier-deny|title|memory|plan]
 *                              [--tool <name> --args <json>] [--clear] [--hang <ms>]
 *
 * `--preset` picks a canned reply shape for paths that parse one; an explicit
 * `--answer` still wins. `--tool` replays one model-requested tool call instead
 * of text, so UI paths that only open on a tool call (the Plan review card)
 * can be exercised without a real model. Every request is recorded, and no
 * request ever leaves this process: the probe is the whole upstream.
 *
 * Endpoints:
 *   POST /v1/chat/completions   (stream and non-stream)
 *   GET  /v1/models
 *   GET  /healthz
 */
import { createServer } from 'node:http'
import { appendFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Read `--name value` / `--name=value` pairs. */
function flag(name, fallback) {
  const argv = process.argv.slice(2)
  const inline = argv.find((item) => item.startsWith(`--${name}=`))
  if (inline !== undefined) return inline.slice(name.length + 3)
  const index = argv.indexOf(`--${name}`)
  return index >= 0 && argv[index + 1] !== undefined ? argv[index + 1] : fallback
}

/** Canned replies for the callers that parse a shape rather than read prose. */
const PRESETS = {
  ok: 'ok',
  // automode's two-stage classifier reads one verdict token.
  'classifier-allow': 'ALLOW',
  'classifier-deny': 'DENY',
  title: '虚拟标题',
  // prime-memory distillation wants parseable JSON back.
  memory: '{"summary":"virtual distillation","items":[]}',
  // Official Timeline interval reports require this strict JSON shape.
  'timeline-report': '{"progress":["虚拟模型完成了时间线脉络整理。","路由与落盘由隔离 lab 记录验证。"],"uncertainties":[],"userActions":[]}',
  // A plan-shaped body; `--tool` is what actually opens the review card.
  plan: '## 虚拟计划\n\n1. 检查输入\n2. 执行变更\n3. 复核结果',
}

const port = Number(flag('port', '4719'))
const logPath = flag('log', 'route-probe.jsonl')
const preset = flag('preset', 'ok')
if (!Object.hasOwn(PRESETS, preset)) {
  console.error(`route-probe: unknown --preset "${preset}"; known: ${Object.keys(PRESETS).join(', ')}`)
  process.exit(2)
}
/** An explicit `--answer` wins over the preset so one-off strings stay possible. */
const explicitAnswer = flag('answer', undefined)
const answer = explicitAnswer !== undefined ? explicitAnswer : PRESETS[preset]
/** Replay one tool call instead of text (empty name means "text reply"). */
const toolName = flag('tool', '')
const toolArgs = flag('args', '{}')
if (toolName !== '') {
  try {
    JSON.parse(toolArgs)
  } catch {
    console.error('route-probe: --args must be JSON when --tool is set')
    process.exit(2)
  }
}
/**
 * Per-model overrides so one probe can serve several measured paths at once:
 * `--map '{"probe-review":{"preset":"classifier-allow"},"probe-plan":{"tool":"exit_plan_mode","args":{"plan":"## 虚拟计划"}}}'`.
 * A model without an entry keeps the process-wide `--preset` / `--tool` reply.
 *
 * With `hang` and `once`, `hangOnce` delays only the follow-up request after the
 * one-shot tool call was spent, so the tool can execute first and the resulting
 * busy turn stays open long enough for periodic background work in a lab.
 * `toolCycle: 2` repeats that pair per model (tool reply on request 1/3/…),
 * while `hangUnlessTool: <ms>` delays each non-tool reply in the pair.
 * An entry may also set `finish`, the terminal `finish_reason` the stream reports:
 * `{"probe-short":{"preset":"ok","finish":"length"}}` makes that model answer and
 * then claim it hit the output cap, which is how a truncated report is reproduced
 * without a real provider. `stop` (the default) is a complete answer.
 */
const mapRaw = flag('map', '')
let modelMap = null
if (mapRaw !== '') {
  try {
    const parsedMap = JSON.parse(mapRaw)
    if (parsedMap === null || typeof parsedMap !== 'object' || Array.isArray(parsedMap)) throw new Error('object required')
    for (const [key, value] of Object.entries(parsedMap)) {
      if (value === null || typeof value !== 'object') throw new Error(`entry ${key} must be an object`)
      if (value.preset !== undefined && !Object.hasOwn(PRESETS, value.preset)) throw new Error(`entry ${key} has an unknown preset`)
    }
    modelMap = parsedMap
  } catch (error) {
    console.error(`route-probe: bad --map (${String(error)})`)
    process.exit(2)
  }
}
if (process.argv.includes('--clear')) writeFileSync(logPath, '')

/** Append one observation; never let logging break the response. */
function record(entry) {
  try {
    appendFileSync(logPath, `${JSON.stringify({ ts: new Date().toISOString(), ...entry })}\n`)
  } catch (error) {
    console.error('route-probe: could not append the log entry:', error)
  }
}

/** Read a request body as text. */
function readBody(request) {
  return new Promise((resolve) => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk) => { body += chunk })
    request.on('end', () => resolve(body))
  })
}

/** Models that already got their one-shot tool call (see `--map` `once`). */
const servedOnce = new Set()
/** Per-model request indexes for periodic `toolCycle` replies. */
const requestIndexes = new Map()

/**
 * When set, every chat request also logs a truncated tail of its LAST message,
 * so a test can read what the caller fed back (e.g. a tool result) verbatim.
 */
const captureLast = process.argv.includes('--capture-last')

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`)
  if (request.method === 'GET' && url.pathname === '/healthz') {
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ ok: true, port }))
    return
  }
  if (request.method === 'GET' && url.pathname === '/v1/models') {
    record({ path: url.pathname, model: '', authPresent: request.headers.authorization !== undefined, port })
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ object: 'list', data: [{ id: 'probe-model', object: 'model' }] }))
    return
  }
  if (request.method === 'POST' && url.pathname === '/v1/chat/completions') {
    const body = await readBody(request)
    let model = ''
    let stream = false
    let lastMessage = ''
    /** The request's own output cap, when the caller set one (`max_tokens` or `max_completion_tokens`). */
    let maxTokens
    try {
      const parsed = JSON.parse(body)
      model = typeof parsed.model === 'string' ? parsed.model : ''
      stream = parsed.stream === true
      const cap = parsed.max_tokens ?? parsed.max_completion_tokens
      if (typeof cap === 'number' && Number.isFinite(cap)) maxTokens = cap
      if (captureLast) {
        const last = Array.isArray(parsed.messages) ? parsed.messages.at(-1) : undefined
        const content = last?.content
        lastMessage = typeof content === 'string' ? content.slice(0, 600)
          : Array.isArray(content) ? JSON.stringify(content).slice(0, 600)
          : ''
      }
    } catch {
      // A non-JSON body still gets recorded, so a malformed call is visible.
    }
    const pinned = modelMap === null ? undefined : modelMap[model]
    // `once` keeps a replayed tool call from looping: the first request gets the
    // tool call, later ones for that model get plain text (a tool call on every
    // request makes the agent retry it until it is stopped by hand).
    const requestIndex = requestIndexes.get(model) ?? 0
    requestIndexes.set(model, requestIndex + 1)
    const oneShotSpent = pinned?.once === true && servedOnce.has(model)
    if (pinned?.once === true && !oneShotSpent) servedOnce.add(model)
    const toolCycle = Number(pinned?.toolCycle)
    const cycleAllows = Number.isFinite(toolCycle) && toolCycle > 1 ? requestIndex % toolCycle === 0 : true
    const toolOverride = oneShotSpent || !cycleAllows ? undefined : pinned?.tool
    const replyTool = pinned === undefined
      ? toolName
      : (toolOverride === undefined ? '' : String(toolOverride))
    const replyArgs = pinned?.args !== undefined ? JSON.stringify(pinned.args) : toolArgs
    const replyPreset = pinned?.preset !== undefined ? String(pinned.preset) : preset
    const replyAnswer = pinned?.answer !== undefined
      ? String(pinned.answer)
      : (pinned?.preset !== undefined ? PRESETS[pinned.preset] : answer)
    // `finish` reproduces a provider that stopped at its output cap: the reply is
    // complete text, but the terminal reason says the budget ran out. Official
    // callers map that to a truncation error, so a sentinel can prove the error
    // path without a real model. Declared before the log line that records it.
    const replyFinish = pinned?.finish !== undefined ? String(pinned.finish) : 'stop'
    record({ path: url.pathname, model, stream, tool: replyTool, preset: replyPreset, finish: replyFinish, authPresent: request.headers.authorization !== undefined, port, bodyChars: body.length, ...(maxTokens === undefined ? {} : { maxTokens }), ...(captureLast ? { lastMessage } : {}) })
    // `--hang <ms>` opens nothing for that long: a provider profile with a short
    // `streamIdleTimeoutMs` must abort here, which is how the review-timeout write
    // is verified end to end. A map entry may override it per model, so the main
    // model can answer immediately while only the reviewer stalls.
    const cycleHang = pinned?.hangUnlessTool !== undefined && replyTool === '' ? pinned.hangUnlessTool : undefined
    const configuredHang = cycleHang ?? (pinned?.hangOnce === true ? (oneShotSpent ? pinned.hang : 0) : pinned?.hang)
    const hangMs = Number(configuredHang ?? flag('hang', '0'))
    if (Number.isFinite(hangMs) && hangMs > 0) await new Promise((resolve) => setTimeout(resolve, hangMs))
    if (stream) {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
      if (replyTool !== '') {
        const call = { index: 0, id: 'call_probe', type: 'function', function: { name: replyTool, arguments: replyArgs } }
        response.write(`data: ${JSON.stringify({ id: 'probe', object: 'chat.completion.chunk', choices: [{ index: 0, delta: { role: 'assistant', tool_calls: [call] }, finish_reason: null }] })}\n\n`)
        response.write(`data: ${JSON.stringify({ id: 'probe', object: 'chat.completion.chunk', choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] })}\n\n`)
        response.end('data: [DONE]\n\n')
        return
      }
      const chunk = { id: 'probe', object: 'chat.completion.chunk', choices: [{ index: 0, delta: { role: 'assistant', content: replyAnswer }, finish_reason: null }] }
      response.write(`data: ${JSON.stringify(chunk)}\n\n`)
      response.write(`data: ${JSON.stringify({ ...chunk, choices: [{ index: 0, delta: {}, finish_reason: replyFinish }] })}\n\n`)
      response.end('data: [DONE]\n\n')
      return
    }
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({
      id: 'probe',
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: model === '' ? 'probe-model' : model,
      choices: [{ index: 0, message: replyTool === ''
        ? { role: 'assistant', content: replyAnswer }
        : { role: 'assistant', content: null, tool_calls: [{ id: 'call_probe', type: 'function', function: { name: replyTool, arguments: replyArgs } }] }, finish_reason: replyTool === '' ? replyFinish : 'tool_calls' }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    }))
    return
  }
  response.writeHead(404, { 'content-type': 'application/json' })
  response.end(JSON.stringify({ error: { message: `route-probe: no ${request.method} ${url.pathname}` } }))
})

server.listen(port, '127.0.0.1', () => {
  console.log(`route-probe listening on http://127.0.0.1:${port} (log: ${logPath})`)
})
process.on('SIGINT', () => {
  const path = fileURLToPath(new URL(`file:///${logPath.replaceAll('\\', '/')}`))
  server.close(() => {
    console.log(`route-probe stopped (log: ${path})`)
    process.exit(0)
  })
})
