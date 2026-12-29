import * as nodeModule from 'node:module'
import { parse } from 'acorn'
import { isAllowedByList } from './tool-allowlist.js'

/** Static analyzer and inner-guard policy for exempting read-only PTC root `run_code` calls. */

const stripTypes = (nodeModule as unknown as { stripTypeScriptTypes?: (code: string, opts: { mode: string }) => string }).stripTypeScriptTypes

export const PTC_STRIP_AVAILABLE = typeof stripTypes === 'function'

export interface PtcAnalysisOptions {
  readonly allowlist: readonly string[]
  readonly trustedNames?: ReadonlySet<string>
  readonly trustedFunctions?: ReadonlySet<string>
  readonly isUserSourced?: (value: string) => boolean
}

export type TopLevelKind = 'const' | 'let' | 'var' | 'func'

export interface PtcAnalysis {
  readonly verdict: 'exempt' | 'review'
  readonly reason: string
  readonly declared: readonly string[]
  readonly functions: readonly string[]
  readonly declaredKinds: Readonly<Record<string, TopLevelKind>>
  readonly toolNames: readonly string[]
  readonly outerReads: readonly string[]
  readonly callsOuterFunction: boolean
  readonly referencesOuter: boolean
  readonly writesOuter: boolean
  readonly mutatesOuter: boolean
  readonly dynamic: boolean
  readonly zeroOuterWrite: boolean
}

const GLOBAL_NAMES = new Set([
  'inspect', 'console', 'JSON', 'Math', 'Number', 'String', 'Boolean', 'Array', 'Object',
  'Promise', 'Map', 'Set', 'Error', 'TypeError', 'RangeError', 'ToolCallError', 'undefined',
  'NaN', 'Infinity', 'parseInt', 'parseFloat', 'isNaN', 'isFinite',
])
const GLOBAL_CALLS = new Set(['inspect', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'Number', 'String', 'Boolean'])
const NEW_ALLOWED = new Set(['Map', 'Set', 'Error', 'TypeError', 'RangeError'])

const SAFE_METHODS = new Set([
  'map', 'filter', 'forEach', 'find', 'findIndex', 'some', 'every', 'reduce', 'reduceRight',
  'slice', 'concat', 'join', 'includes', 'indexOf', 'lastIndexOf', 'flat', 'flatMap',
  'entries', 'keys', 'values', 'has', 'get', 'toString', 'trim', 'trimStart', 'trimEnd',
  'toUpperCase', 'toLowerCase', 'split', 'charAt', 'charCodeAt', 'substring', 'startsWith',
  'endsWith', 'repeat', 'padStart', 'padEnd', 'replaceAll', 'at', 'parse', 'stringify', 'fromEntries',
  'max', 'min', 'abs', 'floor', 'ceil', 'round', 'all', 'allSettled', 'race',
])
const MUTATING_METHODS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill'])

const PROP_BLACKLIST = new Set([
  'constructor', 'prototype', '__proto__', '__defineGetter__', '__defineSetter__',
  '__lookupGetter__', '__lookupSetter__', 'call', 'apply', 'bind', 'arguments', 'caller', 'callee',
])

export const PTC_ELIGIBLE: ReadonlySet<string> = new Set([
  'read', 'grep', 'glob', 'read_image', 'skill', 'file_search', 'load_workspace_dependencies',
  'list_agents', 'team_task_list', 'team_task_get', 'get_goal', 'schedule_list', 'schedule_view',
  'list_mcp_resources', 'list_mcp_resource_templates', 'read_mcp_resource',
  'session_search', 'session_event_search', 'session_event_read', 'session_event_trace', 'session_trace',
  'conversation_search', 'list_host', 'cordis_inspect', 'list_subagent_models',
  'list_connector_agents', 'list_connector_sessions', 'user_terminal_list', 'user_terminal_read',
  'terminal_list', 'terminal_read', 'job_list', 'job_output',
  'memory_list', 'memory_read', 'memory_search', 'memory_search_graph', 'memory_expand_graph_node',
  'memory_read_scene', 'memory_skill_list', 'memory_skill_read', 'memory_slot_list', 'memory_receipts',
  'memory_conflicts', 'memory_conflicts_rejected',
  'ops_read_files', 'ops_glob', 'ops_grep', 'ops_inspect_local_file', 'ops_read_docx', 'ops_diff',
  'archive_list', 'archive_history',
])

export const PTC_NETWORK_TOOLS: ReadonlySet<string> = new Set([
  'web_search', 'web_search_pro', 'advanced_search', 'multi_search', 'platform_search',
  'domain_search', 'video_search', 'research', 'weather', 'cache_search', 'free_search_test',
  'image_search', 'web_fetch', 'scholar_citations', 'scholar_fulltext',
])

const TOOL_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

function nonEmptyStr(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

function everyUserSourced(values: readonly unknown[], isUserSourced: (v: string) => boolean): boolean {
  return values.length > 0 && values.every(v => nonEmptyStr(v) && isUserSourced(v))
}

/**
 * Shared runtime/static network argument rule: the query/url/location values must
 * be non-empty strings and each must occur verbatim in a user message (`isUserSourced`).
 */
export function networkCallArgumentsAllowed(
  tool: string,
  args: unknown,
  allowlist: readonly string[],
  isUserSourced: (value: string) => boolean,
): boolean {
  if (!isAllowedByList(tool, allowlist) || !PTC_NETWORK_TOOLS.has(tool)) return false
  if (typeof isUserSourced !== 'function' || args === null || typeof args !== 'object' || Array.isArray(args)) return false
  const a = args as Record<string, unknown>
  switch (tool) {
    case 'web_fetch':
      return everyUserSourced([a.url], isUserSourced)
    case 'weather':
      return everyUserSourced([a.location], isUserSourced)
    case 'web_search':
    case 'web_search_pro':
      if (Array.isArray(a.queries)) return everyUserSourced(a.queries, isUserSourced)
      return everyUserSourced([a.query], isUserSourced)
    case 'research':
      return nonEmptyStr(a.question) ? isUserSourced(a.question) : everyUserSourced([a.query], isUserSourced)
    case 'scholar_citations':
      return everyUserSourced([a.doi ?? a.query].filter(x => x !== undefined), isUserSourced)
    case 'scholar_fulltext':
      return everyUserSourced([a.doi ?? a.url ?? a.query].filter(x => x !== undefined), isUserSourced)
    default:
      return everyUserSourced([a.query], isUserSourced)
  }
}

/** Runtime inner-call guard predicate for calls belonging to a plugin-exempted root `run_code`. */
export function isPtcInnerCallAllowed(
  tool: string,
  args: unknown,
  allowlist: readonly string[],
  isUserSourced: (value: string) => boolean,
): boolean {
  if (!isAllowedByList(tool, allowlist)) return false
  if (PTC_ELIGIBLE.has(tool)) return true
  if (PTC_NETWORK_TOOLS.has(tool)) return networkCallArgumentsAllowed(tool, args, allowlist, isUserSourced)
  return false
}

type Ast = { type: string; [key: string]: unknown }
const asAst = (v: unknown): Ast | undefined => (v !== null && typeof v === 'object' && typeof (v as Ast).type === 'string' ? v as Ast : undefined)
const childrenOf = (node: Ast): Ast[] => {
  const out: Ast[] = []
  for (const [k, v] of Object.entries(node)) {
    if (k === 'type' || k === 'loc' || k === 'start' || k === 'end' || k === 'range') continue
    if (Array.isArray(v)) { for (const item of v) { const a = asAst(item); if (a) out.push(a) } }
    else { const a = asAst(v); if (a) out.push(a) }
  }
  return out
}

interface Binding {
  readonly kind: TopLevelKind | 'param' | 'catch'
  isFunction: boolean
  fresh: boolean
  aliasOuter: boolean
  readonly topLevel: boolean
}

interface Scope {
  readonly parent: Scope | null
  readonly names: Map<string, Binding>
  readonly isFunction: boolean
  readonly isProgram: boolean
}

function patternNames(node: Ast | undefined, into: string[]): void {
  if (!node) return
  switch (node.type) {
    case 'Identifier': into.push(node.name as string); return
    case 'RestElement': patternNames(asAst(node.argument), into); return
    case 'AssignmentPattern': patternNames(asAst(node.left), into); return
    case 'ArrayPattern':
    case 'ArrayExpression':
      for (const e of (node.elements as unknown[]) ?? []) patternNames(asAst(e), into)
      return
    case 'ObjectPattern':
    case 'ObjectExpression':
      for (const raw of (node.properties as unknown[]) ?? []) {
        const p = asAst(raw)
        if (!p) continue
        if (p.type === 'Property') patternNames(asAst(p.value), into)
        else patternNames(p, into)
      }
      return
  }
}

function nearestFunctionScope(scope: Scope): Scope {
  let s = scope
  while (!s.isFunction && !s.isProgram && s.parent) s = s.parent
  return s
}

function lookup(scope: Scope, name: string): { binding: Binding; scope: Scope } | undefined {
  let s: Scope | null = scope
  while (s) {
    const b = s.names.get(name)
    if (b) return { binding: b, scope: s }
    s = s.parent
  }
  return undefined
}

function rootMemberIdentifier(node: Ast | undefined): string | undefined {
  let cur = node
  while (cur && cur.type === 'MemberExpression') cur = asAst(cur.object)
  return cur && cur.type === 'Identifier' ? cur.name as string : undefined
}

function isLiteralPropertyKey(prop: Ast): string | undefined {
  if (prop.type !== 'MemberExpression') return undefined
  if (prop.computed !== true) {
    const p = asAst(prop.property)
    return p && p.type === 'Identifier' ? p.name as string : undefined
  }
  const p = asAst(prop.property)
  if (p && p.type === 'Literal' && typeof p.value === 'string') return p.value
  return undefined
}

/** Extract a plain literal object/array/primitive from AST without evaluating code. */
function staticLiteralValue(node: Ast | undefined): { ok: boolean; value: unknown } {
  if (!node) return { ok: false, value: undefined }
  if (node.type === 'Literal') {
    if (node.regex || node.bigint) return { ok: false, value: undefined }
    const v = node.value
    if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return { ok: true, value: v }
    return { ok: false, value: undefined }
  }
  if (node.type === 'TemplateLiteral') {
    const exprs = (node.expressions as unknown[]) ?? []
    const quasis = (node.quasis as Ast[]) ?? []
    if (exprs.length === 0 && quasis.length === 1) return { ok: true, value: (quasis[0]!.value as { cooked?: unknown }).cooked as string }
    return { ok: false, value: undefined }
  }
  if (node.type === 'ArrayExpression') {
    const out: unknown[] = []
    for (const el of (node.elements as unknown[]) ?? []) {
      const r = staticLiteralValue(asAst(el))
      if (!r.ok) return { ok: false, value: undefined }
      out.push(r.value)
    }
    return { ok: true, value: out }
  }
  if (node.type === 'ObjectExpression') {
    const out: Record<string, unknown> = {}
    for (const raw of (node.properties as unknown[]) ?? []) {
      const p = asAst(raw)
      if (!p || p.type !== 'Property' || p.computed === true || p.kind !== 'init') return { ok: false, value: undefined }
      const keyNode = asAst(p.key)
      const key = keyNode?.type === 'Identifier' ? keyNode.name as string : keyNode?.type === 'Literal' ? String(keyNode.value) : undefined
      if (key === undefined || key === '__proto__' || key === 'constructor' || key === 'prototype') return { ok: false, value: undefined }
      const r = staticLiteralValue(asAst(p.value))
      if (!r.ok) return { ok: false, value: undefined }
      Object.defineProperty(out, key, { value: r.value, enumerable: true, writable: true, configurable: true })
    }
    return { ok: true, value: out }
  }
  return { ok: false, value: undefined }
}

/**
 * Analyze one `run_code` program body. Never throws on malformed user/model source:
 * any parse/type-strip failure or unsupported construct yields `verdict: 'review'`.
 * Even when `verdict` is `'review'`, `declared`, `declaredKinds` and `zeroOuterWrite`
 * are populated as best-effort facts for the cross-turn trust engine.
 */
export function analyzePtcProgram(code: unknown, options: PtcAnalysisOptions): PtcAnalysis {
  const failures: string[] = []
  let writesOuter = false
  let mutatesOuter = false
  let dynamic = false
  let callsOuterFunction = false
  let unknownNode = false
  const outerReads = new Set<string>()
  const toolNames: string[] = []
  const fail = (reason: string): void => { if (failures.length < 16) failures.push(reason) }

  const trustedNames = options.trustedNames ?? new Set<string>()
  const trustedFunctions = options.trustedFunctions ?? new Set<string>()
  const allowlist = Array.isArray(options.allowlist) ? options.allowlist : []
  const isUserSourced = options.isUserSourced

  if (typeof code !== 'string' || code.trim() === '' || !stripTypes) {
    return emptyAnalysis(typeof code !== 'string' || code.trim() === '' ? 'empty-code' : 'strip-unavailable')
  }
  let program: Ast
  try {
    const stripped = stripTypes(code, { mode: 'strip' })
    program = parse(stripped, { ecmaVersion: 'latest', sourceType: 'script', allowAwaitOutsideFunction: true }) as unknown as Ast
  } catch {
    return emptyAnalysis('parse-failed')
  }

  const ownScopes = new WeakMap<object, Scope>()
  const programScope: Scope = { parent: null, names: new Map(), isFunction: true, isProgram: true }

  function bindPattern(scope: Scope, pattern: Ast | undefined, kind: Binding['kind'], init?: Ast, fallbackFnScope?: Scope): void {
    const names: string[] = []
    patternNames(pattern, names)
    const targetScope = kind === 'var' && fallbackFnScope ? fallbackFnScope : scope
    const isFn = init !== undefined && (init.type === 'FunctionExpression' || init.type === 'ArrowFunctionExpression' || kind === 'func')
    for (const n of names) {
      targetScope.names.set(n, { kind, isFunction: isFn, fresh: false, aliasOuter: false, topLevel: targetScope.isProgram })
    }
  }

  // Pass 1: build lexical scopes and hoist declarations into their proper scope.
  function buildScopes(node: Ast, scope: Scope): void {
    switch (node.type) {
      case 'Program': {
        ownScopes.set(node, programScope)
        for (const s of (node.body as unknown[]) ?? []) { const a = asAst(s); if (a) buildScopes(a, programScope) }
        return
      }
      case 'FunctionDeclaration': {
        const id = asAst(node.id)
        if (id && typeof id.name === 'string') {
          scope.names.set(id.name, { kind: 'func', isFunction: true, fresh: false, aliasOuter: false, topLevel: scope.isProgram })
        }
        const fnScope: Scope = { parent: scope, names: new Map(), isFunction: true, isProgram: false }
        ownScopes.set(node, fnScope)
        for (const p of (node.params as unknown[]) ?? []) { bindPattern(fnScope, asAst(p), 'param'); visitPatternDefaults(asAst(p), fnScope) }
        const body = asAst(node.body)
        if (body) { ownScopes.set(body, fnScope); for (const s of (body.body as unknown[]) ?? []) { const a = asAst(s); if (a) buildScopes(a, fnScope) } }
        return
      }
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const fnScope: Scope = { parent: scope, names: new Map(), isFunction: true, isProgram: false }
        ownScopes.set(node, fnScope)
        const id = asAst(node.id)
        if (id && typeof id.name === 'string') fnScope.names.set(id.name, { kind: 'func', isFunction: true, fresh: false, aliasOuter: false, topLevel: false })
        for (const p of (node.params as unknown[]) ?? []) { bindPattern(fnScope, asAst(p), 'param'); visitPatternDefaults(asAst(p), fnScope) }
        const body = asAst(node.body)
        if (body) {
          if (body.type === 'BlockStatement') { ownScopes.set(body, fnScope); for (const s of (body.body as unknown[]) ?? []) { const a = asAst(s); if (a) buildScopes(a, fnScope) } }
          else buildScopes(body, fnScope)
        }
        return
      }
      case 'BlockStatement': {
        if (ownScopes.get(node)) { for (const s of (node.body as unknown[]) ?? []) { const a = asAst(s); if (a) buildScopes(a, scope) } return }
        const blockScope: Scope = { parent: scope, names: new Map(), isFunction: false, isProgram: false }
        ownScopes.set(node, blockScope)
        for (const s of (node.body as unknown[]) ?? []) { const a = asAst(s); if (a) buildScopes(a, blockScope) }
        return
      }
      case 'ForStatement':
      case 'ForOfStatement':
      case 'ForInStatement': {
        const loopScope: Scope = { parent: scope, names: new Map(), isFunction: false, isProgram: false }
        ownScopes.set(node, loopScope)
        for (const child of childrenOf(node)) buildScopes(child, loopScope)
        return
      }
      case 'CatchClause': {
        const catchScope: Scope = { parent: scope, names: new Map(), isFunction: false, isProgram: false }
        ownScopes.set(node, catchScope)
        bindPattern(catchScope, asAst(node.param), 'catch')
        const body = asAst(node.body)
        if (body) buildScopes(body, catchScope)
        return
      }
      case 'VariableDeclaration': {
        for (const raw of (node.declarations as unknown[]) ?? []) {
          const d = asAst(raw)
          if (!d) continue
          const init = asAst(d.init)
          bindPattern(scope, asAst(d.id), node.kind as 'var' | 'let' | 'const', init, nearestFunctionScope(scope))
          if (init) buildScopes(init, scope)
          visitPatternDefaults(asAst(d.id), scope)
        }
        return
      }
      default: {
        for (const child of childrenOf(node)) buildScopes(child, scope)
      }
    }
  }

  function visitPatternDefaults(pattern: Ast | undefined, scope: Scope): void {
    if (!pattern) return
    if (pattern.type === 'AssignmentPattern') { buildScopes(asAst(pattern.right)!, scope); return }
    for (const child of childrenOf(pattern)) visitPatternDefaults(child, scope)
  }

  buildScopes(program, programScope)

  function markAliasAfterInit(binding: Binding, init: Ast | undefined, outerAdded: boolean): void {
    if (!init) { binding.fresh = false; binding.aliasOuter = true; return }
    const isFreshLiteral = init.type === 'ArrayExpression' || init.type === 'ObjectExpression'
    const isNewContainer = init.type === 'NewExpression' && NEW_ALLOWED.has(((init.callee as Ast)?.name as string) ?? '')
    binding.fresh = (isFreshLiteral || isNewContainer) && !outerAdded
    binding.aliasOuter = !binding.fresh
  }


  function memberKeyAllowed(m: Ast, forWrite = false): boolean {
    if (m.computed !== true) {
      const p = asAst(m.property)
      return !!p && p.type === 'Identifier' && !PROP_BLACKLIST.has(p.name as string)
    }
    const p = asAst(m.property)
    if (!p || p.type !== 'Literal') return !forWrite
    if (typeof p.value === 'string') return !PROP_BLACKLIST.has(p.value)
    return typeof p.value === 'number' && Number.isInteger(p.value) && p.value >= 0
  }

  function analyzeMember(m: Ast, scope: Scope, inCallReceiver = false): void {
    if (!memberKeyAllowed(m)) { fail('member-key-banned'); return }
    const obj = asAst(m.object)
    if (obj && obj.type === 'Identifier' && obj.name === 'tools') { fail('tools-member-not-callee'); return }
    if (obj) analyzeNode(obj, scope)
    if (m.computed === true) {
      const propNode = asAst(m.property)
      if (propNode && propNode.type !== 'Literal') analyzeNode(propNode, scope)
    }
    if (!inCallReceiver && m.optional === true) { /* optional read is fine */ }
  }

  function analyzeCall(call: Ast, scope: Scope): void {
    if (call.optional === true) { fail('optional-call') ; dynamic = true }
    const callee = asAst(call.callee)
    if (!callee) { fail('callee-missing'); dynamic = true; return }

    if (callee.type === 'MemberExpression' && callee.object && (callee.object as Ast).type === 'Identifier' && ((callee.object as Ast).name === 'tools')) {
      const tool = callee.property && (callee.property as Ast).type === 'Identifier' ? (callee.property as Ast).name as string : ''
      if (callee.computed || callee.optional || !TOOL_NAME_RE.test(tool)) { fail('tools-callee-shape'); dynamic = true }
      else {
        toolNames.push(tool)
        if (!isAllowedByList(tool, allowlist)) { fail('tool-not-allowlisted') }
        else if (PTC_ELIGIBLE.has(tool)) { /* eligible local read */ }
        else if (PTC_NETWORK_TOOLS.has(tool)) {
          const lit = staticLiteralValue(asAst((call.arguments as unknown[])?.[0]))
          if (!lit.ok || !isUserSourced || !networkCallArgumentsAllowed(tool, lit.value, allowlist, isUserSourced)) fail('network-not-user-literal')
        } else {
          fail('tool-not-ptc-eligible')
        }
      }
    } else if (callee.type === 'Identifier') {
      const name = callee.name as string
      if (name === 'tools') { fail('tools-direct-call'); dynamic = true }
      else {
        const hit = lookup(scope, name)
        if (hit) { if (!hit.binding.isFunction && hit.binding.kind !== 'param') { /* calling non-fn binding may TypeError at runtime, safe */ } }
        else if (GLOBAL_CALLS.has(name)) { /* global pure fn */ }
        else if (trustedFunctions.has(name)) { callsOuterFunction = true; if (!outerReads.has(name)) outerReads.add(name) }
        else if (trustedNames.has(name)) { callsOuterFunction = true; fail('callee-untrusted-function-kind') }
        else { fail('callee-unknown-function') }
      }
    } else if (callee.type === 'MemberExpression') {
      const prop = isLiteralPropertyKey(callee)
      if (!prop || callee.computed) { fail('member-method-dynamic'); dynamic = true }
      else if (MUTATING_METHODS.has(prop)) {
        const rootName = rootMemberIdentifier(asAst(callee.object))
        const hit = rootName ? lookup(scope, rootName) : undefined
        if (!hit || !hit.binding.fresh || hit.binding.aliasOuter) { mutatesOuter = true; fail('mutating-method-on-outer') }
      } else if (!SAFE_METHODS.has(prop)) {
        fail('method-not-safe')
      }
      analyzeMember(callee, scope, true)
    } else {
      fail('callee-not-simple')
      dynamic = true
    }

    for (const rawArg of (call.arguments as unknown[]) ?? []) {
      const a = asAst(rawArg)
      if (!a) continue
      if (a.type === 'SpreadElement') analyzeNode(asAst(a.argument)!, scope)
      else analyzeNode(a, scope)
    }
  }

  const ALLOWED_STATEMENTS = new Set([
    'Program', 'ExpressionStatement', 'BlockStatement', 'VariableDeclaration', 'FunctionDeclaration',
    'ReturnStatement', 'IfStatement', 'ForStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement',
    'BreakStatement', 'ContinueStatement', 'TryStatement', 'CatchClause', 'ThrowStatement', 'EmptyStatement',
  ])
  const ALLOWED_EXPRESSIONS = new Set([
    'Identifier', 'Literal', 'TemplateLiteral', 'ArrayExpression', 'ObjectExpression', 'Property', 'SpreadElement',
    'MemberExpression', 'CallExpression', 'NewExpression', 'ArrowFunctionExpression', 'FunctionExpression',
    'AssignmentExpression', 'UpdateExpression', 'UnaryExpression', 'BinaryExpression', 'LogicalExpression',
    'ConditionalExpression', 'SequenceExpression', 'AwaitExpression',
  ])

  function analyzeNode(node: Ast, scope: Scope): void {
    if (!node || typeof node.type !== 'string') { fail('node-invalid'); unknownNode = true; return }
    const t = node.type
    if (!ALLOWED_STATEMENTS.has(t) && !ALLOWED_EXPRESSIONS.has(t)) {
      fail('syntax-forbidden:' + t)
      unknownNode = true
      if (t === 'ImportExpression') dynamic = true
      return
    }

    switch (t) {
      case 'Program':
        for (const s of (node.body as unknown[]) ?? []) analyzeNode(asAst(s)!, scope)
        return
      case 'BlockStatement': {
        const bs = ownScopes.get(node) ?? scope
        for (const s of (node.body as unknown[]) ?? []) { const a = asAst(s); if (a) analyzeNode(a, bs) }
        return
      }
      case 'ExpressionStatement': analyzeNode(asAst(node.expression)!, scope); return
      case 'EmptyStatement': case 'BreakStatement': case 'ContinueStatement':
        if (node.label) { fail('labeled-jump'); unknownNode = true }
        return
      case 'ReturnStatement':
        if (node.argument) analyzeNode(asAst(node.argument)!, scope)
        return
      case 'ThrowStatement': analyzeNode(asAst(node.argument)!, scope); return
      case 'IfStatement':
        analyzeNode(asAst(node.test)!, scope)
        if (node.consequent) analyzeNode(asAst(node.consequent)!, scope)
        if (node.alternate) analyzeNode(asAst(node.alternate)!, scope)
        return
      case 'WhileStatement': case 'DoWhileStatement':
        analyzeNode(asAst(node.test)!, scope)
        analyzeNode(asAst(node.body)!, scope)
        return
      case 'ForStatement': {
        const fs = ownScopes.get(node) ?? scope
        if (node.init) analyzeNode(asAst(node.init)!, fs)
        if (node.test) analyzeNode(asAst(node.test)!, fs)
        if (node.update) analyzeNode(asAst(node.update)!, fs)
        if (node.body) analyzeNode(asAst(node.body)!, fs)
        return
      }
      case 'ForOfStatement': case 'ForInStatement': {
        const fs = ownScopes.get(node) ?? scope
        if (node.await === true) { fail('for-await') ; dynamic = true }
        const left = asAst(node.left)
        if (left) {
          if (left.type === 'VariableDeclaration') {
            for (const raw of (left.declarations as unknown[]) ?? []) {
              const d = asAst(raw)
              if (d) visitPatternDefaults(asAst(d.id), fs)
            }
          } else analyzeNode(left, fs)
        }
        if (node.right) analyzeNode(asAst(node.right)!, fs)
        if (node.body) analyzeNode(asAst(node.body)!, fs)
        return
      }
      case 'TryStatement':
        analyzeNode(asAst(node.block)!, scope)
        if (node.handler) analyzeNode(asAst(node.handler)!, scope)
        if (node.finalizer) analyzeNode(asAst(node.finalizer)!, scope)
        return
      case 'CatchClause': {
        const cs = ownScopes.get(node) ?? scope
        visitPatternDefaults(asAst(node.param), cs)
        analyzeNode(asAst(node.body)!, cs)
        return
      }
      case 'VariableDeclaration':
        for (const raw of (node.declarations as unknown[]) ?? []) {
          const d = asAst(raw)
          if (!d) continue
          const id = asAst(d.id)
          const init = asAst(d.init)
          visitPatternDefaults(id, scope)
          const outerBefore = outerReads.size
          if (init) analyzeNode(init, scope)
          if (id) {
            const names: string[] = []
            patternNames(id, names)
            const outerAdded = outerReads.size > outerBefore
            for (const n of names) {
              const hit = lookup(scope, n)
              if (hit) {
                markAliasAfterInit(hit.binding, init, outerAdded)
                if (init && (init.type === 'FunctionExpression' || init.type === 'ArrowFunctionExpression')) hit.binding.isFunction = true
              }
            }
          }
        }
        return
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        if (node.generator === true) { fail('generator-forbidden'); dynamic = true; return }
        const fs = ownScopes.get(node) ?? scope
        for (const p of (node.params as unknown[]) ?? []) visitPatternDefaults(asAst(p), fs)
        const body = asAst(node.body)
        if (body) {
          if (body.type === 'BlockStatement') analyzeNode(body, fs)
          else analyzeNode(body, fs)
        }
        return
      }
      case 'Identifier': {
        const name = node.name as string
        if (name === 'tools') { fail('tools-alias'); dynamic = true; return }
        const hit = lookup(scope, name)
        if (hit) return
        if (GLOBAL_NAMES.has(name)) return
        if (trustedNames.has(name)) { if (!outerReads.has(name)) outerReads.add(name); return }
        fail('free-identifier-untrusted:' + name.length)
        return
      }
      case 'Literal':
        if (node.regex || node.bigint || (typeof node.value === 'number' && !Number.isFinite(node.value))) { fail('literal-banned'); dynamic = true }
        return
      case 'TemplateLiteral':
        for (const e of (node.expressions as unknown[]) ?? []) analyzeNode(asAst(e)!, scope)
        return
      case 'ArrayExpression':
        for (const e of (node.elements as unknown[]) ?? []) {
          const a = asAst(e)
          if (a) analyzeNode(a, scope)
        }
        return
      case 'ObjectExpression':
        for (const raw of (node.properties as unknown[]) ?? []) {
          const p = asAst(raw)
          if (!p) continue
          if (p.type === 'SpreadElement') { analyzeNode(asAst(p.argument)!, scope); continue }
          if (p.type !== 'Property' || p.kind !== 'init' || p.method === true || p.computed === true) { fail('object-prop-banned'); return }
          const keyNode = asAst(p.key)
          const key = keyNode?.type === 'Identifier' ? keyNode.name as string : keyNode?.type === 'Literal' ? String(keyNode.value) : ''
          if (!key || PROP_BLACKLIST.has(key) || key === '__proto__') { fail('object-key-banned'); return }
          analyzeNode(asAst(p.value)!, scope)
        }
        return
      case 'MemberExpression': analyzeMember(node, scope); return
      case 'CallExpression': analyzeCall(node, scope); return
      case 'NewExpression': {
        const c = asAst(node.callee)
        if (!c || c.type !== 'Identifier' || !NEW_ALLOWED.has(c.name as string)) { fail('new-not-allowed') ; return }
        for (const rawArg of (node.arguments as unknown[]) ?? []) {
          const a = asAst(rawArg)
          if (a) analyzeNode(a.type === 'SpreadElement' ? asAst(a.argument)! : a, scope)
        }
        return
      }
      case 'AssignmentExpression': {
        const left = asAst(node.left)
        if (!left) { fail('assign-left-missing') ; return }
        if (left.type === 'Identifier') {
          const hit = lookup(scope, left.name as string)
          if (!hit || left.name === 'tools') { writesOuter = true; fail('assign-nonlocal') ; return }
        } else if (left.type === 'MemberExpression') {
          if (!memberKeyAllowed(left, true)) { fail('member-key-banned'); return }
          const rootName = rootMemberIdentifier(left)
          const hit = rootName ? lookup(scope, rootName) : undefined
          if (!hit || !hit.binding.fresh || hit.binding.aliasOuter) {
            writesOuter = true; mutatesOuter = true; fail('member-assign-outer') ; return
          }
          analyzeNode(left, scope)
        } else {
          fail('assign-destructure-banned')
          return
        }
        analyzeNode(asAst(node.right)!, scope)
        return
      }
      case 'UpdateExpression': {
        const arg = asAst(node.argument)
        if (!arg || arg.type !== 'Identifier' || !lookup(scope, arg.name as string)) { fail('update-nonlocal'); return }
        return
      }
      case 'UnaryExpression':
        if (node.operator === 'delete') { fail('delete-banned') ; return }
        analyzeNode(asAst(node.argument)!, scope)
        return
      case 'BinaryExpression': case 'LogicalExpression':
        analyzeNode(asAst(node.left)!, scope)
        analyzeNode(asAst(node.right)!, scope)
        return
      case 'ConditionalExpression':
        analyzeNode(asAst(node.test)!, scope)
        analyzeNode(asAst(node.consequent)!, scope)
        analyzeNode(asAst(node.alternate)!, scope)
        return
      case 'SequenceExpression':
        for (const e of (node.expressions as unknown[]) ?? []) analyzeNode(asAst(e)!, scope)
        return
      case 'AwaitExpression':
        analyzeNode(asAst(node.argument)!, scope)
        return
      case 'SpreadElement':
        analyzeNode(asAst(node.argument)!, scope)
        return
      default:
        unknownNode = true
        fail('unhandled-node:' + t)
    }
  }

  analyzeNode(program, programScope)

  const declared: string[] = []
  const functions: string[] = []
  const declaredKinds: Record<string, TopLevelKind> = {}
  for (const [name, b] of programScope.names) {
    declared.push(name)
    if (b.isFunction) functions.push(name)
    declaredKinds[name] = (b.kind === 'const' || b.kind === 'let' || b.kind === 'var' || b.kind === 'func') ? b.kind : 'let'
  }
  const zeroOuterWrite = !writesOuter && !mutatesOuter && !dynamic && !unknownNode && !callsOuterFunction && failures.length === 0
  return {
    verdict: failures.length === 0 ? 'exempt' : 'review',
    reason: failures[0] ?? 'ok',
    declared,
    functions,
    declaredKinds,
    toolNames: [...new Set(toolNames)],
    outerReads: [...outerReads],
    callsOuterFunction,
    referencesOuter: outerReads.size > 0,
    writesOuter,
    mutatesOuter,
    dynamic,
    zeroOuterWrite,
  }
}

function emptyAnalysis(reason: string): PtcAnalysis {
  return {
    verdict: 'review', reason, declared: [], functions: [], declaredKinds: {},
    toolNames: [], outerReads: [], callsOuterFunction: false, referencesOuter: false,
    writesOuter: false, mutatesOuter: false, dynamic: true, zeroOuterWrite: false,
  }
}

/** Root-run_code exemption outcome, including per-response ordering context. */
export function evaluatePtcRootCandidate(
  code: unknown,
  options: PtcAnalysisOptions & { readonly earlierFailureOrPending?: boolean },
): PtcAnalysis & { readonly exempt: boolean } {
  const analysis = analyzePtcProgram(code, options)
  if (analysis.verdict !== 'exempt') return { ...analysis, exempt: false }
  if (options.earlierFailureOrPending && analysis.referencesOuter) {
    return { ...analysis, exempt: false, reason: 'earlier-root-not-completed-cleanly' }
  }
  return { ...analysis, exempt: true }
}