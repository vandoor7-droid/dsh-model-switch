/**
 * Per-session capability route derivation.
 *
 * Model Switch stores one deployment-wide route per capability (the flat
 * settings fields) plus, per provider, a saved provider group. Nothing is
 * written when a session changes provider: this module DERIVES the route a
 * capability should use for one session from (a) the session's own provider and
 * (b) the stored group table. Two sessions on different providers therefore
 * resolve independently, and no session's actions rewrite another session's
 * route.
 *
 * The session's provider is read from durable, official state in this order:
 * the `modelSelection` session projection (`pending` before `lastUsed`, so a
 * selection the user just made counts), then the latest logged request-context
 * route, then the latest `request/header` route. Every read is optional: a
 * session with no observable provider, an unregistered projection, or a
 * profile without the projection package all resolve to the deployment default,
 * which is exactly the pre-derivation behavior.
 *
 * All functions are pure except the readers, which never throw and never write.
 */
import type { Context } from '@deepseek-ai/cordis';
import type { Session } from '@deepseek-ai/dsh-session';
import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types';
import { type ProviderGroupConfig, type ProviderGroupExtras, type ProviderGroups } from './provider-group.js';
import { type ConfigGroup, type SessionGroupState } from './config-group.js';
/** Capabilities whose route can be derived per session. */
export type CapabilityId = 'compaction' | 'autoReview' | 'title' | 'subagent' | 'memory' | 'vision' | 'timelineReport';
/** A complete pinned route; either half missing means "follow the default". */
export interface CapabilityRoute {
    readonly provider: string;
    readonly model: string;
}
/**
 * Settings fields a route can be derived from. Structurally satisfied by
 * {@link ModelSwitchSettings}; declared separately so the resolver stays pure
 * and testable without a host runtime.
 */
export interface RouteBearingSettings {
    readonly subagentMode?: string;
    readonly subagentProvider?: string;
    readonly subagentModel?: string;
    readonly subagentReasoningEffort?: string;
    readonly autoReviewProvider?: string;
    readonly autoReviewModel?: string;
    readonly compactProvider?: string;
    readonly compactModel?: string;
    readonly titleProvider?: string;
    readonly titleModel?: string;
    readonly memoryProvider?: string;
    readonly memoryModel?: string;
    /** Distillation reasoning effort; blank keeps the memory plugin's auto resolution. */
    readonly memoryReasoningEffort?: string;
    readonly visionProvider?: string;
    readonly visionModel?: string;
    /** Report route for the official Timeline plugin; unset keeps the conversation route. */
    readonly timelineReportProvider?: string;
    readonly timelineReportModel?: string;
    /** Report reasoning effort; blank keeps the pinned model's own default. */
    readonly timelineReportReasoningEffort?: string;
    readonly providerGroups?: ProviderGroups;
    /**
     * Additional groups per provider.
     * @deprecated Frozen with the per-provider multi-group feature; nothing reads it.
     */
    readonly providerGroupExtras?: ProviderGroupExtras;
    /**
     * Session → pinned group; absent means the provider's default group.
     * @deprecated Frozen with the per-provider multi-group feature; nothing reads it.
     */
    readonly sessionGroupPins?: Readonly<Record<string, {
        readonly provider: string;
        readonly groupId: string;
    }>>;
    /** Global configuration groups; a group route or the session state selects one. */
    readonly configGroups?: readonly ConfigGroup[];
    /** Session → desired group; absent means the provider's default group. */
    readonly sessionGroupState?: Readonly<Record<string, SessionGroupState>>;
}
/**
 * The deployment-wide route for one capability: the flat settings pair.
 * @param settings - live Model Switch settings; undefined means none are reachable.
 * @param capability - capability whose flat pair is read.
 * @returns The complete pair, or undefined when the capability stays at its official/derived default.
 */
export declare function deploymentRoute(settings: RouteBearingSettings | undefined, capability: CapabilityId): CapabilityRoute | undefined;
/** The distillation route plus the reasoning effort a distillation call carries. */
export interface MemoryRoute extends CapabilityRoute {
    readonly reasoningEffort?: string;
}
/**
 * The distillation route one deployment should use.
 *
 * Distillation is a background pipeline with no session of its own, so a caller
 * without a session resolves through the deployment default provider (the
 * provider the profile starts sessions on). A caller that knows the session
 * passes both: the session's group then outranks that provider's default group,
 * which is what makes the dialog group switch move the distillation route. A
 * group without a memory pin falls back to the flat memory pair; an empty pair
 * leaves the memory plugin at its own default. The reasoning effort rides the
 * same layering: the group's effort, else the flat effort, else the memory
 * plugin's own auto resolution.
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider (or the deployment default, without a session).
 * @param sessionId - the session whose stored group should win, when known.
 * @returns The complete route, or undefined when nothing is pinned.
 */
export declare function memoryRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): MemoryRoute | undefined;
/**
 * The distillation route one explicit group asks for.
 *
 * A dialog switch names the group outright, which outranks any stored session
 * state: the pick has to move the route even when the state write has not
 * reached the Host yet, or the two seats disagree for as long as that write
 * takes. A group without a memory pin falls back to the provider's default
 * group (and then the flat pair), exactly like the session form.
 * @param settings - live Model Switch settings.
 * @param groupId - the group named by the switch; `''` asks for the default group.
 * @param provider - the provider that session runs, when one is observable.
 * @returns The complete route, or undefined when nothing is pinned.
 */
export declare function memoryRouteForGroup(settings: RouteBearingSettings | undefined, groupId: string, provider: string | undefined): MemoryRoute | undefined;
/**
 * The vision backend route one deployment should use.
 *
 * dsh-vision-router's backend chain is deployment-wide with no session of its
 * own, so the group key is the deployment default provider — the same key the
 * memory route uses. A provider without a group falls back to the flat vision
 * pair; an empty pair leaves the vision plugin on its own chain.
 * @param settings - live Model Switch settings.
 * @param provider - the deployment default provider, when one is observable.
 * @returns The complete pair, or undefined when nothing is pinned.
 */
export declare function visionRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined): CapabilityRoute | undefined;
/** One capability's route plus the reasoning effort a subagent spawn also carries. */
export interface SubagentRoute extends CapabilityRoute {
    readonly reasoningEffort?: string;
}
/**
 * The route a subagent spawn should use for one parent-session provider.
 *
 * A saved group for that provider pins the spawn; otherwise the flat Subagent
 * card pins it, but only in `fixed` mode — `follow-main` IS the official inherit
 * path, expressed by leaving the request untouched rather than by naming it.
 * @param settings - live Model Switch settings.
 * @param provider - the delegating session's provider, when one is observable.
 * @returns The complete route, or undefined for official inherit.
 */
export declare function subagentRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): SubagentRoute | undefined;
/**
 * One provider's saved route for one capability.
 * @param settings - live Model Switch settings carrying the group table.
 * @param provider - the session's provider; blank or unknown resolves to undefined.
 * @param capability - capability whose group pin is read.
 * @returns The complete group pair, or undefined when the group pins nothing here.
 */
export declare function groupRoute(settings: RouteBearingSettings | undefined, provider: string | undefined, capability: CapabilityId, sessionId?: string): CapabilityRoute | undefined;
/**
 * Title routing may observe only the real supplier when an older host folds a
 * twin selection into its logged request header. The stored full group's main
 * supplier is then additional public evidence that this session still runs it.
 * Routes-only groups keep the stricter ownership rule in sessionGroupOf.
 */
export declare function titleGroupRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): {
    readonly route: CapabilityRoute;
    readonly groupId: string;
} | undefined;
/**
 * The group a session actually runs.
 *
 * The session's provider decides it: a group route (`ms-<groupId>`) names its
 * global group, and any real provider resolves that provider's single default
 * group. The stored state only fills the two cases the provider cannot answer:
 * a caller that knows the session but not its provider (the reviewer request
 * carries only the session id), and a group that pins no main model at all —
 * entering such a group swaps capability routes and leaves the main model
 * where it is.
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider; blank means "not known".
 * @param sessionId - the session whose stored state is read.
 * @returns the resolved group, or undefined when nothing names one.
 */
export declare function sessionGroupOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): ProviderGroupConfig | undefined;
/**
 * One provider group's pin for one capability, as the settings page shows it.
 */
export interface CapabilityGroupPin {
    /** The provider whose sessions this group applies to. */
    readonly provider: string;
    /** The pinned route. */
    readonly route: CapabilityRoute;
    /** A subagent spawn's effort; only meaningful for `subagent`. */
    readonly reasoningEffort?: string;
}
/**
 * Every provider group that overrides one capability, provider-sorted.
 *
 * Reads the stored table only and never attributes a session, so a caller can
 * describe the layering ("this is the default; these groups override it")
 * without claiming which layer a given session receives.
 * @param groups - the normalized provider → group map.
 * @param capability - capability whose group pins are collected.
 * @returns The complete pins, ordered by provider id; empty when no group pins it.
 */
export declare function capabilityGroupPins(groups: ProviderGroups | undefined, capability: CapabilityId): readonly CapabilityGroupPin[];
/**
 * The route one capability should use for one session.
 *
 * A saved provider group for the session's provider wins; otherwise the flat
 * deployment default applies. An unknown session provider skips every group, so
 * a session Model Switch cannot attribute keeps the deployment default.
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider, when one is observable.
 * @param capability - capability being resolved.
 * @returns The complete pair, or undefined for the capability's official default.
 */
export declare function resolveCapabilityRoute(settings: RouteBearingSettings | undefined, provider: string | undefined, capability: CapabilityId, sessionId?: string): CapabilityRoute | undefined;
/**
 * The route one Timeline interval report should run on.
 *
 * Four layers, highest first: the global group the session actually runs, that
 * provider's own default group, the deployment-wide report pair, then the
 * conversation route (undefined). The second layer is what a session outside any
 * group receives, which is why an ordinary provider's group now reaches reports
 * too — the group table is read for the provider a report is about to use, not
 * only for the group routes this plugin registers adapters for.
 *
 * Only the pair is answered. The report's controls — reasoning effort, output
 * budget — belong to the official Timeline row that builds the request, and this
 * plugin never supplies them: a pin decides which model answers, nothing else.
 * @param settings - live Model Switch settings.
 * @param provider - the provider the report would otherwise use (the session's).
 * @param sessionId - the session the report belongs to, when known.
 * @returns The complete route, or undefined to keep the conversation route.
 */
export declare function timelineReportRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): CapabilityRoute | undefined;
/** The `modelSelection` projection state this module reads. */
interface ModelSelectionState {
    readonly lastUsed?: ModelSelection | null;
    readonly pending?: ModelSelection | null;
    /**
     * The official wire view of the same state: `{ lastUsed, next }`, where
     * `next` is the selection a request has not consumed yet (internally
     * `pending`). Some `stateOf` faces hand back this wire shape instead of the
     * internal fold, so both fields are read; without this fallback the freshest
     * supplier was invisible and the view fell back to the previous request header.
     */
    readonly next?: ModelSelection | null;
}
/**
 * Read the state of the durable model-selection projection.
 *
 * Prefers the retained handle and falls back to the deprecated registry-level
 * read while preparation runs, or on a host that never had the handle API. Both
 * faces are synchronous, so every caller keeps its synchronous contract; a
 * profile without the projection package resolves to undefined, which callers
 * already treat as "no observable provider".
 * @param ctx - context that may expose `sessionProjections`.
 * @param session - the session whose selection is read.
 * @returns The projection state, or undefined when none is readable.
 */
export declare function modelSelectionStateOf(ctx: Context, session: Session): ModelSelectionState | undefined;
/**
 * Start (or reuse) the handle registration behind {@link modelSelectionStateOf}.
 *
 * Callers may await this to install the handle before the first read; readers
 * that do not await it simply keep using the deprecated face until it settles.
 * @param ctx - context that may expose `sessionProjections`.
 * @returns Whether a handle was retained once preparation settled.
 */
export declare function prepareModelSelectionProjection(ctx: Context): Promise<boolean>;
/**
 * The provider one session is using, from official durable state.
 *
 * Preferred source is the session's own model selection (it covers a switch the
 * client has sent but no request has consumed yet); the logged request-context
 * and request-header routes cover profiles without the projection package and
 * replayed sessions that never emitted a selection.
 * @param ctx - context used for the optional projection read.
 * @param session - the session to resolve; undefined resolves to undefined.
 * @returns The provider, or undefined when nothing durable names one.
 */
export declare function sessionProviderOf(ctx: Context, session: Session | undefined, fallbackProvider?: string): string | undefined;
/**
 * The subagent route one exact session's spawns should use.
 * @param ctx - context used for the optional session reads.
 * @param session - the delegating session; undefined keeps official inherit.
 * @param settings - live Model Switch settings.
 * @returns The complete route, or undefined for official inherit.
 */
export declare function sessionSubagentRouteOf(ctx: Context, session: Session | undefined, settings: RouteBearingSettings | undefined): SubagentRoute | undefined;
export {};
