/**
 * Model Switch-owned session-naming row.
 *
 * The official naming rows hardwire the naming route at registration time: the
 * configured provider/model pair wins over the session's own logged route for
 * every session in the profile. This row registers ONE provider of its own and
 * resolves the route PER REQUEST instead, so a session whose provider has a
 * saved group is named through that group's pair while every other session keeps
 * following its own model.
 *
 * The call itself stays inside the official implementation: the auxiliary-LLM
 * package records exactly the route that was called in `session/title-llm-request`,
 * so the durable record and the actual request can never disagree. Nothing is
 * remounted when settings change — the route is read through on every naming
 * request — so a settings save can neither interrupt an in-flight naming request
 * nor leave the profile without a registered provider.
 *
 * Two official auxiliary-LLM lines are supported, selected at runtime from the
 * module surface, because the 0.2.1 release replaced the shared title call:
 * - Up to DSH 0.2.0 (`generateSessionTitleWithLlm`): the module owns the system
 *   prompt, input framing, and output validation; the shared policy carries the
 *   title-length targets.
 * - DSH 0.2.1+ (`executeSessionTitleLlm`): the provider owns the system prompt,
 *   the input, the reasoning-effort selection, and the output interpretation;
 *   the shared policy carries execution controls only. This row mirrors the
 *   official provider's wording and interpretation so a configured route keeps
 *   the official behavior.
 *
 * A naming request that fails is retried once with a widened output budget
 * (max-token failures only) and then falls through the remaining route
 * candidates — the session group's pair, the deployment-wide pair, the row's own
 * pair, then the session's logged route — so one unavailable model or provider
 * cannot leave the session on its deterministic fallback title forever.
 *
 * `cordis.patch.yml` disables the official rows (the seam allows one registered
 * provider per context), and this row mirrors the cadence a disabled row
 * declared, so a profile that restated the row as all-prompts keeps its cadence.
 *
 * @module dsh-model-switch/session-title
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader'
import type {
  SessionTitleAutomaticMode,
  SessionTitleProvider,
  SessionTitleProviderId,
  SessionTitleProviderRequest,
  SessionTitleProviderResult,
  SessionTitleUserMessage,
} from '@deepseek-ai/dsh-session-title'
import type { ResolvedSessionTitleLlmConfig } from '@deepseek-ai/dsh-session-title-llm'
import type { ModelSwitchSettings } from './host-settings.js'
import { titleSettingsReaderOf } from './title-settings-reader.js'
import { delegationOf, hasOfficialAuxiliaryRow, migratePinFor } from './auxiliary-model-compat.js'
import { recordTitleRoute, titleRoutingStatus } from './title-routing-diagnostics.js'
import {
  deploymentRoute,
  titleGroupRouteOf,
  sessionProviderOf,
  type CapabilityRoute,
  type RouteBearingSettings,
} from './session-route.js'

/** Official session-title provider row this module supersedes. */
const OFFICIAL_TITLE_ROW = 'session-title-llm'

/** The auxiliary-LLM package carrying the shared naming policy and call. */
const TITLE_LLM_PACKAGE = '@deepseek-ai/dsh-session-title-llm'

/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
export const name = 'model-switch-session-title'

/** The loader names the disabled row, and the seam services the call needs are awaited before the first naming request. */
export const inject = ['loader', 'sessionTitle', 'llm']

/** One official cadence package; the row's own package selects which one this profile runs. */
export interface TitleCadence {
  /** Official npm package that declares this cadence. */
  readonly pkg: string
  /** Provider id recorded with every generated title; mirrors the official registration. */
  readonly id: SessionTitleProviderId
  /** When the service starts automatic generation. */
  readonly automatic: SessionTitleAutomaticMode
  /** Whether only the first human message is framed into the request. */
  readonly firstPromptOnly: boolean
}

/** Both official cadence packages, in the order a profile may declare them. */
export const TITLE_CADENCES: readonly TitleCadence[] = Object.freeze([
  Object.freeze({
    pkg: '@deepseek-ai/dsh-session-title-first-prompt-llm',
    id: 'session-title-first-prompt-llm' as SessionTitleProviderId,
    automatic: 'first-prompt' as SessionTitleAutomaticMode,
    firstPromptOnly: true,
  }),
  Object.freeze({
    pkg: '@deepseek-ai/dsh-session-title-all-prompts-llm',
    id: 'session-title-all-prompts-llm' as SessionTitleProviderId,
    automatic: 'all-prompts' as SessionTitleAutomaticMode,
    firstPromptOnly: false,
  }),
])

/** Execution controls both official auxiliary-LLM lines validate; defaults mirror the shipped official rows. */
const EXECUTION_DEFAULTS = Object.freeze({ maxInputBytes: 4096, maxOutputTokens: 64, timeoutMs: 60_000 })

/** Provider-owned title-length targets: required by the pre-0.2.1 line and moved into providers by 0.2.1. */
const TARGET_DEFAULTS = Object.freeze({ targetWords: 5, targetCjkCharacters: 10 })

/** Execution keys accepted by both lines; provider-owned keys are excluded on purpose. */
const EXECUTION_KEYS = Object.freeze(['maxInputBytes', 'maxOutputTokens', 'timeoutMs', 'provider', 'model'])

/** Title-length targets that shape the system instruction. */
export interface TitleLengthTargets {
  readonly targetWords: number
  readonly targetCjkCharacters: number
}

/** Route-bearing execution policy shared by both official auxiliary-LLM lines. */
export interface TitleLlmPolicy {
  readonly maxInputBytes: number
  readonly maxOutputTokens: number
  readonly timeoutMs: number
  readonly provider?: string
  readonly model?: string
}

/** The model metadata `executeSessionTitleLlm` hands its reasoning selector. */
export interface TitleModelMetadata {
  readonly reasoning?: { readonly efforts?: readonly { readonly id: string }[] }
}

/** Provider-owned preparation for one 0.2.1+ auxiliary title request. */
export interface PreparedTitleCall {
  readonly system: string
  readonly input: string
  readonly messageSeqs: readonly SessionTitleUserMessage['seq'][]
  readonly selectReasoningEffort: (model: TitleModelMetadata) => string | undefined
}

/** One content block of the assembled 0.2.1+ auxiliary response. */
export interface TitleResponseBlock {
  readonly type: string
  readonly text?: string
}

/** The assembled 0.2.1+ auxiliary response this row interprets. */
export interface TitleLlmResponse {
  readonly blocks: readonly TitleResponseBlock[]
  readonly finish: { readonly kind: string }
  readonly model: { readonly provider: string; readonly model: string }
}

/** The auxiliary-LLM module surface; the call entry point differs per DSH line. */
type TitleLlmModule = typeof import('@deepseek-ai/dsh-session-title-llm')

/** Pre-0.2.1 shared call: it owns framing and returns the finished title. */
type LegacyTitleCall = (
  ctx: Context,
  config: ResolvedSessionTitleLlmConfig,
  request: SessionTitleProviderRequest,
  messages: readonly SessionTitleUserMessage[],
  titleProvider: SessionTitleProviderId,
) => Promise<SessionTitleProviderResult>

/** 0.2.1+ shared call: it returns the assembled response for the provider to interpret. */
type ModernTitleCall = (
  ctx: Context,
  config: TitleLlmPolicy,
  request: SessionTitleProviderRequest,
  titleProvider: SessionTitleProviderId,
  prepared: PreparedTitleCall,
) => Promise<TitleLlmResponse>

/**
 * Read one call entry point without assuming it exists.
 *
 * The module namespace of a host line that does not export the name can throw on
 * access (mocked namespaces do), so a missing entry point reads as undefined
 * instead of failing the row.
 * @param module - the loaded auxiliary-LLM package.
 * @param key - the call entry point to read.
 * @returns The callable, or undefined when this line does not expose it.
 */
function titleCallOf(module: TitleLlmModule, key: 'executeSessionTitleLlm' | 'generateSessionTitleWithLlm'): ((...args: never[]) => unknown) | undefined {
  try {
    const value = (module as unknown as Record<string, unknown>)[key]
    return typeof value === 'function' ? value as (...args: never[]) => unknown : undefined
  } catch {
    return undefined
  }
}

/** The untrusted policy split both lines consume. */
export interface SplitTitlePolicy {
  readonly execution: Record<string, unknown>
  readonly targets: TitleLengthTargets
}

/**
 * The cadence one official package name declares.
 * @param pkg - the disabled row's package name.
 * @returns The matching cadence, or undefined for a row this row cannot mirror.
 */
export function titleCadence(pkg: string | undefined): TitleCadence | undefined {
  if (pkg === undefined) return undefined
  return TITLE_CADENCES.find(cadence => cadence.pkg === pkg)
}

/**
 * Overlay the session-resolved route over the row's own validated policy.
 *
 * A resolved route always names both halves. When nothing resolves, the row's
 * own policy is returned unchanged: an explicit pair the profile configured on
 * the official row stays the deployment default, and a row without one keeps
 * following each session's logged route.
 * @param config - policy validated from the disabled official row.
 * @param route - session-resolved naming route, or undefined for the row's own policy.
 * @returns A detached config for one naming request.
 */
export function composeTitleRoute(config: TitleLlmPolicy, route: CapabilityRoute | undefined): TitleLlmPolicy {
  if (route === undefined) return config
  return { ...config, provider: route.provider, model: route.model }
}

/**
 * Frame the exact human messages one naming revision represents.
 * @param messages - every eligible human message of the revision.
 * @param firstPromptOnly - cadence flag: true mirrors the first-prompt provider.
 * @returns The selected messages, in order.
 * @throws when a first-prompt cadence receives an empty revision — the official provider's own contract.
 */
export function selectTitleMessages(
  messages: readonly SessionTitleUserMessage[],
  firstPromptOnly: boolean,
): readonly SessionTitleUserMessage[] {
  if (!firstPromptOnly) return messages
  const first = messages[0]
  if (first === undefined) throw new Error('first-prompt title provider requires one human message')
  return [first]
}

/** The id the experimental session-titles bundle inserts for all-prompts naming. */
const ALL_PROMPTS_ROW = 'optional-session-title-all-prompts'

/**
 * Locate the official session-title provider row in the loader tree.
 *
 * Disabled entries stay in the tree, so a name-matched disable still matches.
 * The all-prompts row wins when it is present: that row only exists while the
 * experimental session-titles bundle is composed, and its presence is exactly
 * the user's choice to update titles with every prompt. The default
 * first-prompt row is the fallback when that bundle is off.
 * @param loader - the host loader, when one is reachable.
 * @returns The official entry to mirror, or undefined when this profile has no such row.
 */
export function officialTitleEntry(loader: Loader | undefined): Entry | undefined {
  if (!loader) return undefined
  const allPrompts = TITLE_CADENCES[1]
  const firstPrompt = TITLE_CADENCES[0]
  let fallback: Entry | undefined
  for (const entry of loader.entries()) {
    if (entry.id === ALL_PROMPTS_ROW) return entry
    const pkg = entry.options?.name
    if (typeof pkg === 'string' && allPrompts !== undefined && pkg === allPrompts.pkg) return entry
    if (fallback === undefined && entry.id === OFFICIAL_TITLE_ROW) fallback = entry
    else if (fallback === undefined && firstPrompt !== undefined && pkg === firstPrompt.pkg) fallback = entry
  }
  return fallback
}

/**
 * Copy the official row's stored config, ignoring non-object payloads.
 * @param entry - the official session-title provider entry.
 * @returns A plain object spread; missing or invalid configs become `{}`. The
 * result is untrusted: the profile may be hand-edited, so the official policy
 * validator runs over it before any naming request is served.
 */
export function forwardedConfig(entry: Entry): Record<string, unknown> {
  const raw: unknown = entry.options?.config
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>
  return {}
}

/**
 * The official package name this row mounts (either cadence).
 * @param entry - the official session-title provider entry.
 * @returns The package name, or undefined when the row declares none.
 */
export function officialTitlePackage(entry: Entry): string | undefined {
  const pkg = entry.options?.name
  if (typeof pkg !== 'string' || pkg.trim() === '') return undefined
  return pkg
}

/** A positive integer, or undefined for anything else (blank, fractional, negative, non-number). */
function positiveInteger(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) return undefined
  return value
}

/**
 * Split one untrusted stored policy into the halves both official lines accept.
 *
 * Execution controls pass through untouched (an invalid value still fails the
 * official validator). Absent execution fields fall back to the shipped
 * official defaults, because a profile that mounts no official row has no
 * policy to forward and this row must still run. Title-length targets are read
 * here for the system instruction: the pre-0.2.1 line wants them in its shared
 * config, while 0.2.1 moved them into each provider.
 * @param forwarded - the disabled official row's stored config.
 * @returns The execution subset and the title-length targets.
 */
export function splitTitlePolicy(forwarded: Record<string, unknown>): SplitTitlePolicy {
  const execution: Record<string, unknown> = {}
  for (const key of EXECUTION_KEYS) {
    const value = forwarded[key]
    if (value !== undefined) execution[key] = value
  }
  for (const [key, fallback] of Object.entries(EXECUTION_DEFAULTS)) {
    if (execution[key] === undefined) execution[key] = fallback
  }
  return {
    execution,
    targets: {
      targetWords: positiveInteger(forwarded.targetWords) ?? TARGET_DEFAULTS.targetWords,
      targetCjkCharacters: positiveInteger(forwarded.targetCjkCharacters) ?? TARGET_DEFAULTS.targetCjkCharacters,
    },
  }
}

/**
 * Detect the 0.2.1+ auxiliary-LLM line.
 * @param module - the loaded auxiliary-LLM package.
 * @returns Whether the module exposes the provider-prepared call.
 */
export function isModernTitleModule(module: TitleLlmModule): boolean {
  return titleCallOf(module, 'executeSessionTitleLlm') !== undefined
}

/** One validated naming policy: the execution config plus the targets the system instruction needs. */
export interface ResolvedNamingPolicy {
  readonly config: TitleLlmPolicy
  readonly targets: TitleLengthTargets
}

/**
 * Validate the stored policy through the official validator of the installed line.
 * @param module - the loaded auxiliary-LLM package.
 * @param forwarded - the disabled official row's stored config.
 * @returns The validated execution config and title-length targets.
 * @throws when the official validator rejects the stored policy.
 */
export function resolveNamingPolicy(module: TitleLlmModule, forwarded: Record<string, unknown>): ResolvedNamingPolicy {
  const split = splitTitlePolicy(forwarded)
  const resolve = module.resolveSessionTitleLlmConfig as unknown as (config: unknown) => Partial<TitleLlmPolicy> & Partial<TitleLengthTargets>
  if (isModernTitleModule(module)) {
    // 0.2.1 rejects provider-owned keys in the shared config, so targets stay out.
    return { config: resolve(split.execution) as TitleLlmPolicy, targets: split.targets }
  }
  // Pre-0.2.1 lines require the targets alongside the execution controls.
  const config = resolve({ ...split.execution, ...split.targets })
  return {
    config: config as TitleLlmPolicy,
    targets: {
      targetWords: config.targetWords ?? split.targets.targetWords,
      targetCjkCharacters: config.targetCjkCharacters ?? split.targets.targetCjkCharacters,
    },
  }
}

/**
 * Candidate routes for one naming request, most specific first and deduplicated.
 *
 * The stored session group's pair wins, then the deployment-wide pair, then the
 * row's own configured pair, then the session's logged route. The list is also
 * the fallback order: a failing candidate falls through to the next one.
 * @param settings - live Model Switch settings; undefined skips the stored pairs.
 * @param provider - the delegating session's provider, when one is observable.
 * @param policy - the validated row policy (its own pair is the third candidate).
 * @param requestRoute - the session's logged main-request route, when one exists.
 * @returns The ordered, deduplicated candidates; empty when only the row policy applies.
 */
export interface TitleRouteResolution {
  readonly source: 'group' | 'deployment' | 'policy' | 'session' | 'none'
  readonly candidates: readonly CapabilityRoute[]
  readonly groupId?: string
}

/**
 * Resolve one naming request to the first configured title layer only.
 * A group title pin is exclusive: failure never falls through to a provider
 * default or the main conversation model. Only an unconfigured naming path
 * follows the official session route.
 */
export function resolveTitleRoute(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  policy: TitleLlmPolicy,
  requestRoute: CapabilityRoute | undefined,
  sessionId?: string,
): TitleRouteResolution {
  const group = titleGroupRouteOf(settings, provider, sessionId)
  if (group !== undefined) return { source: 'group', candidates: [group.route], groupId: group.groupId }
  const deployment = deploymentRoute(settings, 'title')
  if (deployment !== undefined) return { source: 'deployment', candidates: [deployment] }
  if (policy.provider !== undefined && policy.model !== undefined) return { source: 'policy', candidates: [{ provider: policy.provider, model: policy.model }] }
  if (requestRoute !== undefined) return { source: 'session', candidates: [requestRoute] }
  return { source: 'none', candidates: [] }
}

/** Compatibility view for callers that only need the single resolved candidate. */
export function titleRouteCandidates(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  policy: TitleLlmPolicy,
  requestRoute: CapabilityRoute | undefined,
  sessionId?: string,
): readonly CapabilityRoute[] {
  return resolveTitleRoute(settings, provider, policy, requestRoute, sessionId).candidates
}

/** One route candidate with its composed execution config. */
interface TitleAttempt {
  readonly route: CapabilityRoute | undefined
  readonly config: TitleLlmPolicy
}

/**
 * Whether a failure may be retried on another candidate.
 * A superseded or disposed request keeps no budget, and a deadline that fired is
 * the caller's bound, not the route's fault: both end the attempt loop.
 * @param error - the failure thrown by the auxiliary call.
 * @param request - the service-owned request whose signal bounds the work.
 * @returns Whether another candidate may be tried.
 */
export function shouldTryNextCandidate(error: unknown, request: SessionTitleProviderRequest): boolean {
  if (request.signal.aborted) return false
  const code = (error as { readonly code?: unknown } | null)?.code
  return code !== 'SESSION_TITLE_TIMEOUT'
}

/**
 * Whether the failure is the model filling its output budget before finishing.
 * Official lines report this as `title output reached maxOutputTokens`; a widened
 * budget is the only retry that can succeed for it.
 * @param error - the failure thrown by the auxiliary call.
 * @returns Whether one widened-budget retry is worth trying.
 */
export function isMaxTokensFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /maxoutputtokens|max[-_ ]tokens/iu.test(error.message)
}

/**
 * A widened output budget for the same route.
 * @param maxOutputTokens - the policy's configured budget.
 * @returns Four times the budget, capped at 4096 tokens.
 */
export function widerTitleBudget(maxOutputTokens: number): number {
  return Math.min(maxOutputTokens * 4, 4096)
}

/** Asterisk emphasis wrapping a whole line, such as `**Title**`. */
const EMPHASIS_WRAPPER = /^(?<marker>\*{1,3})(?<inner>\S(?:.*\S)?)\k<marker>$/u

/** OSC control sequences, such as a title hyperlink. */
const OSC_SEQUENCE = /(?:\u001B\]|\u009D)(?:(?!\u0007|\u001B\\)[\s\S])*(?:\u0007|\u001B\\|$)/gu
/** Control-sequence-introducer escapes such as SGR color codes. */
const CSI_SEQUENCE = /(?:\u001B\[|\u009B)[0-?]*[ -/]*[@-~]/gu
/** Remaining two-byte ESC control sequences. */
const ESC_SEQUENCE = /\u001B[@-_]/gu
/** Non-whitespace C0/C1 control characters. */
const CONTROL_CHARACTER = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu
/** Directional and invisible controls that can make a displayed title deceptive. */
const DIRECTIONAL_CONTROL = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF]/gu

/**
 * Normalize one accepted title exactly like the official service.
 * @param input - untrusted title text.
 * @returns A terminal-safe, whitespace-normalized one-line title, possibly empty.
 */
export function normalizeTitleText(input: string): string {
  return input
    .replace(OSC_SEQUENCE, '')
    .replace(CSI_SEQUENCE, '')
    .replace(ESC_SEQUENCE, '')
    .replace(CONTROL_CHARACTER, '')
    .replace(DIRECTIONAL_CONTROL, '')
    .replace(/\s+/gu, ' ')
    .trim()
}

/**
 * Take the title from model output: the first non-empty line, without asterisk
 * emphasis wrapping that whole line. Models that disregard the one-line
 * instruction put the title first and commentary after it.
 * @param text - joined text blocks of the auxiliary response.
 * @returns The candidate title line.
 */
export function titleFromOutput(text: string): string {
  const line = text.split(/\r?\n/u).map(item => item.trim()).find(item => item.length > 0) ?? ''
  const groups = EMPHASIS_WRAPPER.exec(line)?.groups
  const marker = groups?.['marker']
  const inner = groups?.['inner']
  return marker === undefined || inner === undefined || inner.includes(marker) ? line : inner
}

/**
 * Interpret one assembled 0.2.1+ response as a title.
 * Rejects terminal tool-call and max-token outcomes exactly like the official
 * provider, so the row keeps the official acceptance rules.
 * @param response - the assembled auxiliary response.
 * @returns A non-empty normalized title.
 * @throws when the finish reason, a tool-call block, or empty text makes the response unusable.
 */
export function titleFromResponse(response: TitleLlmResponse): string {
  switch (response.finish.kind) {
    case 'stop':
      break
    case 'tool-calls':
      throw new Error('session-title-llm: title output must contain text only')
    case 'max-tokens':
      throw new Error('session-title-llm: title output reached maxOutputTokens')
    default:
      throw new Error(`session-title-llm: unsupported finish reason "${String(response.finish.kind)}"`)
  }
  if (response.blocks.some(block => block.type === 'tool-call')) throw new Error('session-title-llm: title output must contain text only')
  const title = normalizeTitleText(titleFromOutput(response.blocks.filter(block => block.type === 'text').map(block => block.text ?? '').join(' ')))
  if (title.length === 0) throw new Error('session-title-llm: title model produced no text')
  return title
}

/**
 * Select the route's least supported reasoning effort for a title call, as the
 * official 0.2.1 provider does: naming is a short auxiliary task, and a full
 * reasoning budget can consume the whole output allowance.
 * @param model - the prepared model metadata.
 * @returns The first declared effort id, or undefined when the model has none.
 */
export function selectTitleReasoningEffort(model: TitleModelMetadata): string | undefined {
  return model.reasoning?.efforts?.[0]?.id
}

/**
 * The official 0.2.1+ system instruction, including the optional current-title anchor.
 * @param targets - title-length targets.
 * @param hasCurrentTitle - whether the request is anchored to an existing provider title.
 * @returns The system prompt text.
 */
export function titleSystemPrompt(targets: TitleLengthTargets, hasCurrentTitle: boolean): string {
  return [
    'Create a concise title for an AI coding-assistant session from the supplied human messages.',
    'Return only the title on one line, **in plain text of natural language**, with no quotes, prefix, explanation, Markdown, XML, or terminal control codes. No code is allowed.',
    'Use the language of the messages.',
    `Aim for about ${targets.targetWords} words in non-CJK languages or ${targets.targetCjkCharacters} CJK characters.`,
    'If the messages give little to name, still return a short best-effort title, such as Greeting, instead of explaining.',
    ...(hasCurrentTitle
      ? [
          'An existing title is supplied as currentTitle. If it still accurately describes the main topic or task, return it exactly unchanged.',
          'Follow-up questions, additional details within the same topic, acknowledgements such as "thanks", and requests to continue do not by themselves justify a title change.',
          'Do not reword, polish, shorten, or replace synonyms in an adequate title. Keeping its exact wording takes priority over the target length.',
          'Change the title only when the messages materially change or expand the main topic or task so that the existing title is no longer accurate.',
        ]
      : []),
  ].join('\n')
}

/**
 * Frame the exact messages as JSON so user text cannot break structural delimiters.
 * @param messages - the selected human messages.
 * @param currentTitle - the accepted provider title to anchor on, when there is one.
 * @returns The framed user input.
 */
export function frameTitleInput(messages: readonly SessionTitleUserMessage[], currentTitle: string | undefined): string {
  if (currentTitle === undefined) {
    return `Generate the session title from this JSON array of human messages:\n${JSON.stringify(messages)}`
  }
  return `Update the session title from this JSON object:\n${JSON.stringify({ currentTitle, messages })}`
}

/**
 * The accepted provider title of one request, when the service supplied one.
 * Only a provider-sourced title anchors an update; a fallback title does not.
 * @param request - the service-owned naming request.
 * @returns The current title, or undefined when there is nothing to anchor on.
 */
function currentProviderTitle(request: SessionTitleProviderRequest): string | undefined {
  const current = (request as { readonly currentTitle?: { readonly title?: unknown; readonly source?: { readonly kind?: unknown } } }).currentTitle
  if (current === undefined || current.source?.kind !== 'provider' || typeof current.title !== 'string') return undefined
  return current.title
}

/**
 * Run one candidate through the auxiliary-LLM line the profile installed.
 * @param ctx - this row's context, exposing `llm`.
 * @param module - the loaded auxiliary-LLM package.
 * @param plan - the profile's naming policy and cadence.
 * @param request - service-owned session, message revision, and cancellation.
 * @param attempt - one candidate route with its composed config.
 * @returns The official provider result.
 */
async function runTitleCall(
  ctx: Context,
  module: TitleLlmModule,
  plan: NamingPlan,
  request: SessionTitleProviderRequest,
  attempt: TitleAttempt,
): Promise<SessionTitleProviderResult> {
  const messages = selectTitleMessages(request.messages, plan.cadence.firstPromptOnly)
  const execute = titleCallOf(module, 'executeSessionTitleLlm')
  if (execute !== undefined) {
    const anchor = plan.cadence.firstPromptOnly ? undefined : currentProviderTitle(request)
    const prepared: PreparedTitleCall = {
      system: titleSystemPrompt(plan.targets, anchor !== undefined),
      input: frameTitleInput(messages, anchor),
      messageSeqs: messages.map(message => message.seq),
      selectReasoningEffort: selectTitleReasoningEffort,
    }
    const response = await (execute as unknown as ModernTitleCall)(ctx, attempt.config, request, plan.cadence.id, prepared)
    return { title: titleFromResponse(response), messageSeqs: prepared.messageSeqs, model: response.model }
  }
  const legacy = titleCallOf(module, 'generateSessionTitleWithLlm') as LegacyTitleCall | undefined
  if (legacy === undefined) {
    throw new Error(`model-switch: ${TITLE_LLM_PACKAGE} exposes no title call this row understands`)
  }
  // The pre-0.2.1 shared policy requires the provider-owned targets.
  const config: ResolvedSessionTitleLlmConfig = { ...plan.targets, ...attempt.config } as unknown as ResolvedSessionTitleLlmConfig
  return legacy(ctx, config, request, messages, plan.cadence.id)
}

/**
 * Execute one naming request through the official implementation.
 *
 * The route is resolved from the session being titled — its provider selects the
 * saved group, the flat settings pair is the deployment default — and every
 * candidate is tried in order until one succeeds. A max-token failure first gets
 * one widened-budget retry on the same route; every other failure moves on.
 * @param ctx - this row's context, exposing `llm`.
 * @param module - the loaded auxiliary-LLM module.
 * @param plan - the profile's fixed naming policy.
 * @param request - service-owned session, message revision, and cancellation.
 * @returns The official provider result.
 * @throws The last candidate failure when every candidate fails.
 */
async function generateTitle(
  ctx: Context,
  module: TitleLlmModule,
  plan: NamingPlan,
  request: SessionTitleProviderRequest,
  settingsReader: () => ModelSwitchSettings | undefined,
): Promise<SessionTitleProviderResult> {
  const mainProvider = sessionProviderOf(ctx, request.session) ?? request.route?.provider ?? ''
  const mainModel = request.route?.model ?? ''
  const resolution = resolveTitleRoute(settingsReader(), mainProvider, plan.config, request.route, request.session?.id)
  const recorded = new Set<string>()
  const observe = (outcome: 'routed' | 'same-route' | 'followed-session' | 'failed' | 'no-route', route: CapabilityRoute | undefined, detail?: string): void => {
    const key = outcome + '|' + (route === undefined ? '' : route.provider + '/' + route.model)
    if (recorded.has(key)) return
    recorded.add(key)
    recordTitleRoute({
      sessionId: request.session?.id ?? null,
      main: { provider: mainProvider, model: mainModel },
      source: resolution.source,
      ...(resolution.groupId === undefined ? {} : { groupId: resolution.groupId }),
      ...(route === undefined ? {} : { to: route }),
      outcome,
      ...(detail === undefined ? {} : { detail }),
    })
  }
  if (resolution.source === 'none') observe('no-route', undefined)
  const attempts: readonly TitleAttempt[] = resolution.candidates.length === 0
    ? [{ route: undefined, config: plan.config }]
    : resolution.candidates.map(route => ({ route, config: composeTitleRoute(plan.config, route) }))
  let lastError: unknown
  let failedRoute: CapabilityRoute | undefined
  for (const attempt of attempts) {
    failedRoute = attempt.route
    try {
      const result = await runTitleCall(ctx, module, plan, request, attempt)
      const chosen = attempt.route ?? result.model
      const followed = resolution.source === 'session' || resolution.source === 'none'
      const outcome = chosen === undefined ? 'no-route' : followed ? 'followed-session' : chosen.provider === mainProvider && chosen.model === mainModel ? 'same-route' : 'routed'
      observe(outcome, chosen)
      if (outcome === 'routed' && chosen !== undefined) ctx.logger.info(`model-switch: session title routed ${request.session?.id ?? 'unknown-session'} ${mainProvider}/${mainModel} -> ${chosen.provider}/${chosen.model} (group=${resolution.groupId ?? resolution.source})`)
      return result
    } catch (error) {
      lastError = error
      if (!shouldTryNextCandidate(error, request)) break
      if (!isMaxTokensFailure(error)) continue
      const widened: TitleAttempt = {
        route: attempt.route,
        config: { ...attempt.config, maxOutputTokens: widerTitleBudget(attempt.config.maxOutputTokens) },
      }
      try {
        const result = await runTitleCall(ctx, module, plan, request, widened)
        const chosen = widened.route ?? result.model
        const followed = resolution.source === 'session' || resolution.source === 'none'
        observe(chosen === undefined ? 'no-route' : followed ? 'followed-session' : chosen.provider === mainProvider && chosen.model === mainModel ? 'same-route' : 'routed', chosen)
        return result
      } catch (retryError) {
        lastError = retryError
        if (!shouldTryNextCandidate(retryError, request)) break
      }
    }
  }
  const detail = lastError instanceof Error ? lastError.message : String(lastError)
  if (!request.signal.aborted) {
    observe('failed', failedRoute, detail)
    ctx.logger.warn(`model-switch: session title generation failed on ${failedRoute === undefined ? 'the official naming policy' : failedRoute.provider + '/' + failedRoute.model}; the configured title route is not bypassed to the main model: ${detail}`)
  }
  throw lastError
}

/** One fixed naming implementation: the resolved policy, the length targets, and the row's cadence. */
interface NamingPlan {
  readonly cadence: TitleCadence
  readonly config: TitleLlmPolicy
  readonly targets: TitleLengthTargets
}

/** Resolve the naming plan for one official row, or the shipped defaults when no row exists. */
function planFor(ctx: Context, module: TitleLlmModule, entry: Entry | undefined): NamingPlan | undefined {
  const cadence = titleCadence(entry === undefined ? undefined : officialTitlePackage(entry)) ?? TITLE_CADENCES[0]
  if (cadence === undefined) return undefined
  const forwarded: Record<string, unknown> = entry === undefined ? {} : forwardedConfig(entry)
  let policy: ResolvedNamingPolicy
  try {
    policy = resolveNamingPolicy(module, forwarded)
  } catch (cause) {
    ctx.logger.error('model-switch: the official session-title row has no valid naming policy; naming keeps the deterministic fallback')
    ctx.logger.error(cause)
    return undefined
  }
  return { cadence, config: policy.config, targets: policy.targets }
}

/** One naming plan bound to a live route resolver. */
function providerOf(
  ctx: Context,
  module: TitleLlmModule,
  plan: NamingPlan,
  settingsReader: () => ModelSwitchSettings | undefined,
): SessionTitleProvider {
  return {
    id: plan.cadence.id,
    automatic: plan.cadence.automatic,
    generate: request => generateTitle(ctx, module, plan, request, settingsReader),
  }
}

/**
 * Whether the official auxiliary-model plane owns session naming right now or is
 * declared to own it once its service finishes loading.
 * @param ctx - this row's context.
 * @returns true when this row must not take the naming provider slot.
 */
function officialNamingActive(ctx: Context): boolean {
  if (hasOfficialAuxiliaryRow(ctx)) return true
  return delegationOf(ctx, 'auto').state === 'official'
}

/** Timing knobs for the takeover choreography (exported for tests). */
export const TAKEOVER_RETRY_DELAY_MS = 10
/** How many times the takeover re-checks after disabling the official row. */
export const TAKEOVER_MAX_ATTEMPTS = 20

/**
 * The single naming-provider slot this row serves.
 *
 * DSH's session-title service accepts exactly one registered provider, and the
 * official rows (`session-title-llm`, and the experimental row the
 * `dsh-experimental-session-titles-bundle` inserts) compete for the same slot.
 * This row therefore mirrors one official row and owns the slot; when another
 * official row activates anyway (the experimental bundle inserts its row after
 * this plugin's patch layer, so a static `disabled` cannot reach it), it yields
 * the slot so that row's own registration succeeds — no activation warning —
 * and then disables that row and takes the slot back with its cadence mirrored.
 * Every step uses released seams: the `loader/patch-context` waterfall, the
 * public `Entry.update`, and `sessionTitle.register` plus its disposer.
 */
class NamingSeam {
  private disposer: (() => Promise<void>) | undefined
  private plan: NamingPlan

  constructor(
    private readonly ctx: Context,
    private readonly module: TitleLlmModule,
    private readonly settingsReader: () => ModelSwitchSettings | undefined,
    plan: NamingPlan,
  ) {
    this.plan = plan
  }

  /** The cadence currently registered. */
  get cadence(): TitleCadence {
    return this.plan.cadence
  }

  /** Whether this row currently owns the slot. */
  get claimed(): boolean {
    return this.disposer !== undefined
  }

  /**
   * Register this row's provider with the given plan.
   * @param plan - the naming plan to serve (defaults to the current one).
   * @returns true when the slot is ours, false when another provider holds it.
   */
  claim(plan: NamingPlan = this.plan): boolean {
    this.plan = plan
    if (this.disposer !== undefined) return true
    try {
      this.disposer = this.ctx.sessionTitle.register(providerOf(this.ctx, this.module, plan, this.settingsReader))
      return true
    } catch {
      return false
    }
  }

  /** Release the slot (the service lets the next registration replace a closing one). */
  yieldSlot(): void {
    const disposer = this.disposer
    this.disposer = undefined
    if (disposer === undefined) return
    try {
      disposer()
    } catch (cause) {
      this.ctx.logger.error('model-switch: releasing the session-title provider failed')
      this.ctx.logger.error(cause)
    }
  }

  /** Swap the served plan, re-registering only when the slot is already ours. */
  retarget(plan: NamingPlan): void {
    if (!this.claimed) {
      this.plan = plan
      return
    }
    this.yieldSlot()
    this.claim(plan)
  }
}

/**
 * Whether one loader entry declares an official naming provider this row supersedes.
 *
 * The package name is the authoritative identity: the takeover disables the
 * matched entry, which disposes its fiber, so an id-only match could reach a
 * group or an unrelated plugin's row with a recycled id.
 */
export function isOfficialTitleRow(entry: Entry | undefined): boolean {
  if (entry === undefined) return false
  const pkg = entry.options?.name
  return typeof pkg === 'string' && TITLE_CADENCES.some(cadence => cadence.pkg === pkg)
}

/** The id one entry is known by (the loader's leaf id, not a nested path). */
function leafId(entry: Entry): string | undefined {
  const raw = entry.options?.id
  return typeof raw === 'string' ? raw : undefined
}

/**
 * The one-shot guidance for the layer-order naming conflict.
 *
 * An id-disable in this plugin's bundle patch cannot reach a row the
 * session-titles bundle inserts in a LATER layer, so the profile's bundle
 * order decides whether the official naming row arrives disabled. The runtime
 * takeover still displaces it, but that order leaves the composition one
 * "did not activate" warning away from blocking unrelated profile-persisting
 * writes (observed in the lab: prime-memory settings-set rolling back on the
 * composition warning). Names the two durable profile-side fixes.
 */
export const NAMING_CONFLICT_GUIDANCE = 'an official naming row is enabled in the composed tree (the session-titles bundle composes after dsh-model-switch, so this plugin id-disable cannot reach it). The takeover displaces it at runtime; to also keep the composition clean, either move the session-titles bundle before dsh-model-switch in the profile bundles list, or add a profile-patch row with id optional-session-title-all-prompts and disabled: true'

/**
 * Every official naming row the loader currently has instantiated and enabled.
 *
 * A row that is enabled here may be about to run its own `register()`, so this
 * row must not take the slot first: the official registration would throw
 * "already registered", and a failed activation aborts the whole composition —
 * the way saving a model provider used to fail while both rows were enabled.
 * @param ctx - this row's context.
 * @returns The live enabled rows, empty when the profile keeps none.
 */
function enabledOfficialRows(ctx: Context): Entry[] {
  const loader = ctx.get('loader', false) as { entries?(): Iterable<Entry> } | undefined
  if (typeof loader?.entries !== 'function') return []
  const rows: Entry[] = []
  for (const candidate of loader.entries()) {
    if (!isOfficialTitleRow(candidate)) continue
    if ((candidate as { disabled?: boolean }).disabled === true) continue
    rows.push(candidate)
  }
  return rows
}

/**
 * Install the takeover choreography for naming rows that activate after this one.
 *
 * `loader/patch-context` runs inside the official entry's own `_init`, before its
 * plugin's `apply`, and it receives that entry. At that point the entry's
 * `options` are final, so this row can yield the slot first — the official
 * `register()` then succeeds instead of throwing the "already registered"
 * activation warning — and afterwards disable that row through the public
 * `Entry.update` and take the slot back with its cadence mirrored.
 * @param ctx - this row's context.
 * @param module - the auxiliary-LLM package.
 * @param seam - the slot owner.
 * @returns The takeover disposer and the official rows it displaced.
 */
function installTakeover(ctx: Context, module: TitleLlmModule, seam: NamingSeam): { dispose: () => void; displaced: ReadonlySet<Entry> } {
  /** Entries already handled, so a repeated patch-context does not loop. */
  const handled = new Set<Entry>()
  /** Official rows this takeover disabled; re-enabled if the official plane arrives late. */
  const displaced = new Set<Entry>()
  /** Entries with a reclaim cycle in flight, so two triggers cannot race. */
  const reclaiming = new Set<Entry>()
  /** False once this takeover is disposed (row unload or official plane release). */
  let live = true

  /** Restore one row this takeover disabled, without touching a row the user disabled. */
  const restoreDisplaced = async (entry: Entry): Promise<void> => {
    try {
      await entry.update({ disabled: false })
    } catch {
      /* composition may refuse the restore */
    }
  }

  /** True when this takeover may still touch the loader and claim the slot. */
  const stillActive = (): boolean => live && rowStillActive(ctx) && !officialNamingActive(ctx)

  /** After the yield, disable the official row and take the slot back. */
  const reclaim = async (entry: Entry, plan: NamingPlan): Promise<void> => {
    // Disabling a loader entry disposes its fiber, so the target has to be the
    // official naming provider itself: an id-only match could reach a group or
    // another plugin's row. The package name is the authoritative identity here
    // and is final by the time this runs.
    const pkg = entry.options?.name
    const official = typeof pkg === 'string' && TITLE_CADENCES.some(cadence => cadence.pkg === pkg)
    if (!official) {
      ctx.logger.info(`model-switch: skipped a naming-row candidate without an official cadence package (${String(leafId(entry) ?? 'unknown')})`)
      return
    }
    // A row the user already disabled is not ours to touch (or to re-enable later).
    if ((entry as { readonly disabled?: unknown }).disabled === true) return
    if (reclaiming.has(entry)) return
    if (!stillActive()) {
      seam.yieldSlot()
      titleRoutingStatus.active = false
      return
    }
    reclaiming.add(entry)
    try {
      for (let attempt = 0; attempt < TAKEOVER_MAX_ATTEMPTS; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, attempt === 0 ? 0 : TAKEOVER_RETRY_DELAY_MS))
        // The timer is an await: the official plane may have arrived, or this
        // row may have been disposed, while it ran. Never touch the loader or
        // claim the slot after that.
        if (!stillActive()) {
          seam.yieldSlot()
          titleRoutingStatus.active = false
          return
        }
        let updateFailed = false
        try {
          await entry.update({ disabled: true })
        } catch (cause) {
          // A profile layer may refuse the write; the in-memory disable stands and
          // the next startup simply repeats this takeover.
          updateFailed = true
          ctx.logger.info('model-switch: the displaced naming row could not be persisted as disabled; the takeover repeats next startup')
          ctx.logger.info(String(cause))
        }
        // `Entry.update` merges `options` into the entry before its first await
        // (`Entry.merge` then fiber disposal / patch-context), so a rejection can
        // still leave this row disabled in memory. Ownership is read from the
        // same row: it was enabled before this call and is disabled now; a row
        // the user had already disabled returned above and is never restored.
        const disabledByUs = (entry as { readonly disabled?: unknown }).disabled === true
        // `entry.update` is an await too. If the official service went live (or
        // this row was unloaded) while the disable was in flight, the release
        // path ran before this entry reached `displaced`: undo our disable and
        // leave the slot to the official plane instead of claiming it back.
        if (!stillActive()) {
          if (disabledByUs) await restoreDisplaced(entry)
          seam.yieldSlot()
          titleRoutingStatus.active = false
          return
        }
        if (disabledByUs) {
          displaced.add(entry)
          if (!updateFailed) ctx.logger.info(`model-switch: disabled the official naming row ${String(leafId(entry) ?? 'unknown')} (${pkg}) so the naming provider slot stays configurable`)
        }
        if (seam.claim(plan)) {
          ctx.logger.info(`model-switch: displaced the official naming row ${String(leafId(entry) ?? 'unknown')}; its ${plan.cadence.automatic} cadence and policy are mirrored by the configurable naming route`)
          return
        }
      }
      // Either another registration owns the slot or the displaced row's own
      // registration is still releasing: naming keeps following that owner instead
      // of guessing a route, so this is reported once and never thrown.
      ctx.logger.info(`model-switch: another session-title provider owns the seam after the official naming row ${String(leafId(entry) ?? 'unknown')} was displaced; naming follows it while it is active`)
    } finally {
      reclaiming.delete(entry)
    }
  }

  /**
   * The row an event names.
   *
   * The loader hands the emitting entry as the event's `this`, but cordis does
   * not rebind `this` for listeners added through `ctx.on`, so a listener can
   * also receive the payload as its first argument. Both shapes are accepted;
   * the real Host always provides one of them.
   */
  const entryOfEvent = (self: unknown, first: unknown): Entry | undefined => {
    // Cordis listeners run with `this` bound to the emitting context and the
    // payload as the first argument. Prefer the payload; only fall back to
    // `this` for hosts that invoke the listener with the entry itself.
    for (const candidate of [first, self]) {
      if (candidate !== null && typeof candidate === 'object' && 'options' in candidate) return candidate as Entry
    }
    return undefined
  }

  const listeners: Array<() => void> = []
  const listen = <T>(event: string, listener: T): void => {
    const dispose = (ctx as unknown as {
      on?(name: string, handler: T): (() => void) | undefined
    }).on?.(event, listener)
    if (dispose !== undefined) listeners.push(dispose)
  }
  listen('loader/patch-context', function (this: unknown, first: unknown, second?: unknown) {
    // Waterfall listeners get only `next`; a plain emission carries the payload
    // first. Accept both shapes.
    const nextFn = (typeof first === 'function' ? first : second) as (() => unknown) | undefined
    const entry = entryOfEvent(this, typeof first === 'function' ? undefined : first)
    if (entry === undefined || typeof nextFn !== 'function' || !isOfficialTitleRow(entry) || handled.has(entry)) {
      return nextFn === undefined ? undefined : nextFn()
    }
    handled.add(entry)
    // The plan is resolved synchronously and the slot is yielded before `next()`
    // returns, because the loader runs this entry's plugin `apply` - and with it
    // the official `register()` - immediately after the waterfall completes.
    if (officialNamingActive(ctx)) {
      seam.yieldSlot()
      titleRoutingStatus.active = false
      handled.add(entry)
      return nextFn()
    }
    const plan = planFor(ctx, module, entry)
    if (plan !== undefined) {
      seam.yieldSlot()
      void reclaim(entry, plan)
    }
    return nextFn()
  })
  // A row re-inserted by a bundle layer after a settings rewrite does not always
  // run the patch-context waterfall, but every entry announces itself here before
  // its plugin applies. Freeing the slot first is what keeps that row's own
  // register() from failing with "already registered" (a failed activation aborts
  // the composition, which is how saving a model provider used to fail).
  listen('loader/entry-init', function (this: unknown, first?: unknown) {
    const entry = entryOfEvent(this, first)
    if (entry === undefined || !isOfficialTitleRow(entry) || handled.has(entry)) return
    if (officialNamingActive(ctx)) {
      seam.yieldSlot()
      titleRoutingStatus.active = false
      return
    }
    const plan = planFor(ctx, module, entry)
    if (plan === undefined) return
    handled.add(entry)
    seam.yieldSlot()
    void reclaim(entry, plan)
  })
  // A removed/disabled official row frees the slot; claim it again with the
  // cadence that remains in the tree (first-prompt when the bundle is gone).
  listen('loader/partial-dispose', function (this: unknown, first?: unknown) {
    // A composition teardown starts here, and the rebuilt composition re-inserts
    // bundle-provided rows before this row is disposed again. Releasing the slot
    // when an official naming row goes away is what keeps such a row's own
    // register() from failing with "already registered" — a failed activation
    // aborts the whole composition, which is how saving a model provider used
    // to fail. An unrelated row's teardown must NOT release the slot: doing so
    // left naming without a provider until the next composition.
    const entry = entryOfEvent(this, first)
    if (entry === undefined || !isOfficialTitleRow(entry)) return
    seam.yieldSlot()
    handled.delete(entry)
    if (seam.claimed) return
    if (officialNamingActive(ctx)) return
    const plan = planFor(ctx, module, officialTitleEntry(ctx.get('loader', false)))
    if (plan !== undefined) seam.claim(plan)
  })
  // Rows that were composed before this row ran or are waiting to activate are
  // swept once: an already-active row holds the slot (claim failed) and a
  // pending one must not activate into a collision. Both end with the row
  // disabled and this row serving its cadence.
  const loader = ctx.get('loader', false) as { entries?(): Iterable<Entry> } | undefined
  if (typeof loader?.entries === 'function') {
    let swept = false
    for (const candidate of loader.entries()) {
      if (!isOfficialTitleRow(candidate)) continue
      if ((candidate as { disabled?: boolean }).disabled === true) continue
      const plan = planFor(ctx, module, candidate)
      if (plan === undefined) continue
      swept = true
      void reclaim(candidate, plan)
    }
    // Nothing to displace (the row carries no resolvable cadence): the slot is
    // free, so this row serves its own plan rather than leaving naming fallback.
    if (!swept && !seam.claimed && !officialNamingActive(ctx)) seam.claim()
  }
  // The listeners are effects of this row's fiber on a real Host, so unloading
  // the profile unregisters them; a structural context keeps the same lifetime.
  const disposable = (): void => {
    live = false
    titleRoutingStatus.active = false
    for (const dispose of listeners.splice(0)) dispose()
    seam.yieldSlot()
  }
  const effect = (ctx as unknown as { effect?: (body: () => unknown, label: string) => unknown }).effect
  if (effect !== undefined) {
    const registration = effect(function* () {
      yield disposable
    }, 'model-switch: session-title takeover')
    if (typeof registration === 'function') listeners.push(registration as () => void)
  }
  return { dispose: disposable, displaced: displaced as ReadonlySet<Entry> }
}

/**
 * Mount the Model Switch session-naming row for this profile.
 *
 * A profile with no official naming row, an unrecognized row package, a missing
 * auxiliary-LLM package, or an invalid stored policy keeps the session-title
 * service's deterministic fallback titles and reports the lost capability
 * explicitly instead of guessing a route. The registration is an effect of this
 * row's fiber, so unloading the profile unregisters the provider.
 * @param ctx - this row's context.
 */
/**
 * Whether this row's own fiber is still live.
 *
 * `assertActive()` is the published Cordis guard: it throws once the fiber is
 * disposed, which is the only reliable signal here (the context object itself
 * stays usable). An `await` in front of a registration has to re-check it.
 * @param ctx - this row's context.
 * @returns true while registration still has an owner.
 */
function rowStillActive(ctx: Context): boolean {
  try {
    (ctx as unknown as { fiber?: { assertActive?: () => void } }).fiber?.assertActive?.()
    return true
  } catch {
    return false
  }
}

export async function apply(ctx: Context): Promise<void> {
  // The official auxiliary-model plane owns this task once it declares its row
  // or its service: the row can be declared before the service is live, and the
  // loader may run this row before that service registers. Registering a second
  // provider would double-own `session-title` and break both sides, so this row
  // withdraws completely instead of competing.
  const delegation = delegationOf(ctx, 'auto')
  const officialDeclared = hasOfficialAuxiliaryRow(ctx)
  const migrateLegacyTitle = (): void => {
    // Hand the pinned naming choice over once: the official plane reads its own
    // preference row, so a legacy pin would otherwise be silently lost.
    const legacy = titleSettingsReaderOf(ctx)()
    migratePinFor(ctx, {
      titleProvider: legacy?.titleProvider,
      titleModel: legacy?.titleModel,
    })
  }
  if (delegation.state === 'official' || officialDeclared) {
    if (delegation.state === 'official') migrateLegacyTitle()
    else {
      // The declaration is ahead of its service: migrate once the service is live.
      const injectLater = (ctx as unknown as { inject?: (deps: string[], cb: () => void) => unknown }).inject
      if (typeof injectLater === 'function') {
        injectLater.call(ctx, ['auxiliaryModel'], () => {
          if (delegationOf(ctx, 'auto').state === 'official') migrateLegacyTitle()
        })
      }
    }
    ctx.logger.info('model-switch: the official auxiliary-model plane owns session naming; this row withdraws')
    return
  }
  // The settings route is optional: a scope that depends on `modelSwitch` reads
  // it, while the row itself never waits for it — an absent `model-switch` row
  // keeps official naming behavior instead of leaving this row pending. The
  // reader's identity is stable for the row's lifetime and re-reads the current
  // service on every request, so a settings save or a host rebuild needs no
  // remount and can never interrupt an in-flight naming request.
  titleRoutingStatus.active = true
  const settingsReader = titleSettingsReaderOf(ctx)
  const entry = officialTitleEntry(ctx.get('loader', false))
  // A `disabled` official row is not an instantiated loader entry, so the row to
  // mirror can be absent even while the profile still declares it. Mirroring the
  // shipped first-prompt default keeps model-backed naming alive in that case:
  // dropping the provider here would silently restore fallback titles, which is
  // exactly the capability this row exists to configure.
  if (entry === undefined) ctx.logger.info('model-switch: no instantiated official session-title row to mirror; naming uses the first-prompt cadence')
  let module: TitleLlmModule
  try {
    module = await import(TITLE_LLM_PACKAGE)
  } catch (cause) {
    ctx.logger.error(`model-switch: ${TITLE_LLM_PACKAGE} is unavailable; model-backed session naming cannot run at all`)
    ctx.logger.error(cause)
    titleRoutingStatus.active = false
    return
  }
  // The import awaits: the profile may have been rewritten (dropping this row)
  // while it ran, and registering onto a disposed context throws through the
  // composition instead of just leaving naming unconfigured.
  if (!rowStillActive(ctx)) {
    titleRoutingStatus.active = false
    ctx.logger.info('model-switch: this session-title row was unloaded while its naming package loaded; not registering')
    return
  }
  if (officialNamingActive(ctx)) {
    titleRoutingStatus.active = false
    ctx.logger.info('model-switch: the official auxiliary-model plane owns session naming; this row withdraws')
    return
  }
  const plan = planFor(ctx, module, entry)
  if (plan === undefined) {
    titleRoutingStatus.active = false
    return
  }
  const seam = new NamingSeam(ctx, module, settingsReader, plan)
  // Claim only when no enabled official naming row is live. A composition
  // rewrite (a provider save re-writes the bundle layer, so the inserted row is
  // re-created) makes that row run its own `register()`, and a slot already held
  // here turns it into "already registered" — which aborts the whole activation
  // and fails the save the user was doing. The takeover below displaces every
  // live row and claims the slot once their fibers are gone.
  const pendingOfficial = enabledOfficialRows(ctx).length > 0
  if (pendingOfficial) ctx.logger.warn('model-switch: ' + NAMING_CONFLICT_GUIDANCE)
  if (!pendingOfficial && !seam.claim()) {
    // One provider per context: another row already owns the seam. Handing the
    // slot over is the right outcome when that row is an official naming row —
    // the takeover below still installs, so a later slide back to this row can
    // succeed when the official row is removed.
    ctx.logger.info('model-switch: another session-title provider already owns the seam; naming follows it while it is active')
  }
  const takeover = installTakeover(ctx, module, seam)
  let released = false
  const releaseForOfficial = (): void => {
    if (released) return
    released = true
    takeover.dispose()
    seam.yieldSlot()
    titleRoutingStatus.active = false
    for (const displaced of takeover.displaced) {
      try { void Promise.resolve(displaced.update({ disabled: false })).catch(() => { /* composition may refuse the restore */ }) } catch { /* best effort */ }
    }
    if (delegationOf(ctx, 'auto').state === 'official') migrateLegacyTitle()
    ctx.logger.info('model-switch: the official auxiliary-model plane became available; the plugin session-title row released the naming slot')
  }
  const injectService = (ctx as unknown as { inject?: (deps: string[], cb: () => void) => unknown }).inject
  if (typeof injectService === 'function') {
    injectService.call(ctx, ['auxiliaryModel'], () => {
      if (delegationOf(ctx, 'auto').state === 'official') releaseForOfficial()
    })
  }
}
