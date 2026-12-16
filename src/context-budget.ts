/**
 * Authoritative per-session effective window and compaction trigger readout.
 *
 * Host-only: the arithmetic is the shared `planEffectiveContext`; this module
 * only gathers the live inputs (native adapter capacity, the group compaction
 * model, the forwarded policy and the plugin's headroom mode).
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ModelSwitchSettings } from './host-settings.js'
import { resolveCapabilityRoute } from './session-route.js'
import { planEffectiveContext, resolveEnginePolicy, type EffectiveContextPlan, type PolicyBearingConfig } from './context-window-sync.js'
import { forwardedConfig, officialCompactionEntry } from './compaction.js'

interface LlmShape {
  resolveModelInfo(provider: string, model: string): Promise<{ readonly context?: { readonly contextWindow: number }; readonly defaultMaxTokens?: number }>
}

interface HeaderConfig { readonly provider?: unknown; readonly model?: unknown; readonly maxTokens?: unknown }
interface SessionShape { requestHeader?(): { readonly config?: HeaderConfig } | undefined }

function textOf(value: unknown): string { return typeof value === 'string' ? value.trim() : '' }
function serviceOf<T>(ctx: Context, name: string): T | undefined {
  try { return (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get(name, false) as T | undefined } catch { return undefined }
}

/**
 * Price the effective window and trigger for one session's current route.
 * @param ctx - Host context.
 * @param settings - live Model Switch settings.
 * @param request - connection payload carrying at least `sessionId` (provider optional).
 * @returns the effective plan, or undefined when the route cannot be priced.
 */
export async function effectiveContextForSession(ctx: Context, settings: ModelSwitchSettings | undefined, request: unknown): Promise<EffectiveContextPlan | undefined> {
  const body = (request !== null && typeof request === 'object' ? request : {}) as { sessionId?: unknown; provider?: unknown; model?: unknown }
  const sessionId = textOf(body.sessionId)
  const session = sessionId === '' ? undefined : serviceOf<{ get?(id: string): SessionShape | undefined }>(ctx, 'sessions')?.get?.(sessionId)
  let config: HeaderConfig | undefined
  try { config = session?.requestHeader?.()?.config } catch { config = undefined }
  // The client's projection is authoritative for a dormant or pending route; the
  // live session header is the fallback for older callers that send only a provider.
  const provider = textOf(body.provider) || textOf(config?.provider)
  const model = textOf(body.model) || textOf(config?.model)
  if (provider === '' || model === '') return undefined
  const llm = serviceOf<LlmShape>(ctx, 'llm')
  if (llm === undefined) return undefined
  let info: Awaited<ReturnType<LlmShape['resolveModelInfo']>>
  try { info = await llm.resolveModelInfo(provider, model) } catch { return undefined }
  const native = info.context?.contextWindow
  if (native === undefined) return undefined
  const route = resolveCapabilityRoute(settings, provider, 'compaction', sessionId === '' ? undefined : sessionId)
  let compactWindow: number | undefined
  if (route !== undefined) {
    try { compactWindow = (await llm.resolveModelInfo(route.provider, route.model)).context?.contextWindow } catch { compactWindow = undefined }
  }
  const loader = serviceOf<NonNullable<Parameters<typeof officialCompactionEntry>[0]>>(ctx, 'loader')
  const entry = officialCompactionEntry(loader)
  const forwarded = entry === undefined ? {} : forwardedConfig(entry) as PolicyBearingConfig
  const policy = resolveEnginePolicy(forwarded, provider, model)
  const explicitMax = typeof config?.maxTokens === 'number' && Number.isSafeInteger(config.maxTokens) && config.maxTokens >= 0 ? config.maxTokens : undefined
  const reserved = explicitMax ?? info.defaultMaxTokens ?? 0
  return planEffectiveContext({
    nativeWindowTokens: native,
    compactWindowTokens: compactWindow,
    windowSync: settings?.contextWindowSync !== false,
    reservedCompletionTokens: reserved,
    policy,
    autoHeadroom: settings?.compactionAutoHeadroom === true,
    manualHeadroomTokens: settings?.compactionHeadroomTokens,
  })
}