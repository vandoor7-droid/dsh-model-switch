import { Context, Service } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-settings'
import type {} from '@deepseek-ai/cordis-plugin-loader'
import { Config, readConfig, type Config as ModelSwitchSettingsConfig, type ModelSwitchSettings } from './host-settings.js'
import { RUNTIME_CAPABILITIES } from './runtime-capabilities.js'
import { autoReviewStatus, installOfficialReadOnlyFilter, skipsReadOnly } from './auto-review.js'
import { auxiliaryDelegationStatus } from './auxiliary-model-compat.js'
import { ModelSwitchAdapterRegistry } from './adapter-registry.js'
import { installCapabilitiesRpc } from './capabilities-rpc.js'
import { installGroupProviders } from './twin-adapter.js'
import { installTimelineReportStreamRouting } from './timeline-report-stream.js'
import { installSessionGroupApply } from './session-group-apply.js'
import { allowDshRuntime, compactionUsesWholeWindow } from './compatibility.js'
import { bridgeAgentPresets } from './preset-sync.js'
import { memoryRouteTargetOf, resetMemoryRouteTarget } from './memory-route-target.js'
import { watchPlanCalls } from './plan-doc.js'

declare module '@deepseek-ai/cordis' {
  interface Context { modelSwitch: ModelSwitchRuntime }
  interface Events {
    /** Model Switch settings changed; reread via `modelSwitch.currentSettings()`. */
    'model-switch/settings-update'(): void
    /**
     * A dialog group switch changed which session's group the deployment-wide
     * memory route follows (`memory-route-target`). Emitted after the switch
     * applied, so adapters holding a process-global route re-read it.
     */
    'model-switch/memory-route-target'(): void
  }
}

/** Host owner for Model Switch settings. */
export class ModelSwitchRuntime extends Service {
  static Config = Config
  get capabilities() {
    return {
      ...RUNTIME_CAPABILITIES,
      compactionWholeWindow: compactionUsesWholeWindow(),
      autoReview: autoReviewStatus.held ? { available: true } : { available: false, reason: 'auto-review-takeover' as const },
      auxiliaryDelegation: { state: auxiliaryDelegationStatus.state, tasks: auxiliaryDelegationStatus.tasks },
    }
  }
  readonly adapters = new ModelSwitchAdapterRegistry()
  private presetReady?: Promise<void>
  private source: () => ModelSwitchSettings

  constructor(ctx: Context, entry: ModelSwitchSettingsConfig) {
    super(ctx, 'modelSwitch')
    this.source = () => readConfig(entry)
    // Everything after the service registration is best-effort: a throwing
    // installer must not fail the row, because a failed row is disposed and its
    // `modelSwitch` service goes with it — every dependent row then sits in
    // `pending (waiting for service: modelSwitch)` forever instead of booting.
    try {
      ctx.inject(['settings'], scope => scope.effect(
        () => scope.settings.configure({ auto: false }, ctx.fiber),
        'Model Switch: disable automatic settings form',
      ))
      if (!allowDshRuntime(ctx.logger, 'dsh-model-switch', ['@deepseek-ai/dsh-agent'])) return
      installOfficialReadOnlyFilter(ctx)
      // Group routes first: the RPC reports their live state, and the apply
      // listeners need the registry to know which groups can be entered.
      const groupProviders = installGroupProviders(ctx, () => this.currentSettings())
      installSessionGroupApply(ctx, () => this.currentSettings(), groupProviders)
      // The official report caller only reveals purpose and session on the
      // public llm/stream waterfall, which is where session-aware routing lives.
      installTimelineReportStreamRouting(ctx, () => this.currentSettings(), {
        onRouted: entry => ctx.logger.info(
          `model-switch: timeline report routed ${entry.sessionId ?? 'unknown-session'} `
          + `${entry.from.provider}/${entry.from.model} -> ${entry.to?.provider ?? '?'}/${entry.to?.model ?? '?'}`,
        ),
        onSkipped: entry => {
          if (entry.outcome === 'prepare-failed') {
            ctx.logger.warn(
              `model-switch: timeline report kept on ${entry.from.provider}/${entry.from.model}; `
              + `${entry.to?.provider ?? '?'}/${entry.to?.model ?? '?'} could not be prepared`
              + `${entry.detail === undefined ? '' : ` (${entry.detail})`}`,
            )
          }
        },
      })
      // Plan documents are located from this session's own log; the tap records
      // every plan call this process sees, so arming a goal costs no log read.
      watchPlanCalls(ctx)
      installCapabilitiesRpc(ctx, this.adapters, () => this.capabilities, groupProviders)
      const reconcileMemoryTarget = (): void => {
        try {
          const target = memoryRouteTargetOf()
          if (target !== undefined && target.groupId !== '' && !(this.currentSettings().configGroups ?? []).some(group => group.groupId === target.groupId)) {
            resetMemoryRouteTarget()
            ctx.emit('model-switch/memory-route-target')
          }
        } catch { /* best-effort background route cleanup */ }
      }
      ctx.on('loader/volatile-update', () => {
        reconcileMemoryTarget()
        ctx.emit('model-switch/settings-update')
      })
      ctx.on('model-switch/settings-update', () => reconcileMemoryTarget())
      ctx.emit('model-switch/settings-update')
      this.presetReady = bridgeAgentPresets(ctx)
        .then(bridged => {
          if (bridged.length > 0) ctx.logger.info(`model-switch: bridged agent preset compaction rows (${bridged.join(', ')})`)
        })
        .catch(error => ctx.logger.warn(`model-switch: agent preset bridge failed: ${String(error)}`))
    } catch (error) {
      ctx.logger.error('Model Switch: the host runtime could not finish installing; the modelSwitch service stays registered so dependent rows keep loading')
      ctx.logger.error(error)
    }
  }

  // A live preset update unloads its fiber. Let the Loader finish these updates
  // before plugin-manager checks that all rows are active during a hot install.
  async [Service.init](): Promise<void> {
    await this.presetReady
  }

  /** Count only an actual Auto gate skip. Never modify session permissions. */
  skipOfficialReview(tool: string, args: unknown): boolean {
    if (!skipsReadOnly(this.currentSettings(), tool, args)) return false
    autoReviewStatus.skippedReadOnly += 1
    return true
  }

  currentSettings(): ModelSwitchSettings { return { ...this.source() } }
}
