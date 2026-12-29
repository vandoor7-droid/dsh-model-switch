/**
 * Version-adaptive delegation to the official auxiliary-model plane.
 *
 * DSH 0.4.0-alpha.1 added `ctx.auxiliaryModel`: plugins declare a task
 * (`session-title`, `auto-review`, `timeline-report`, `translation`) and the
 * official service resolves the route from the shared `auxiliary-model` row
 * plus one `auxiliary-model-<task>` preference row.
 *
 * The official plane already owns those three tasks we used to take over, so
 * ownership has to be single: on a host that exposes the service we withdraw
 * completely (no provider registration, no stream rewrite, no settings card)
 * and hand the legacy choices over to the official preference rows once. On an
 * older host the service is absent and nothing changes.
 */
import type { Context } from '@deepseek-ai/cordis';
/** Tasks we withdraw from once the official plane covers them. */
export declare const DELEGATED_TASKS: readonly ["session-title", "auto-review", "timeline-report"];
/** One decision, recomputed whenever the settings or the host change. */
export type AuxiliaryDelegationState = 'official' | 'plugin';
/** The slice of the official service this module reads. */
export interface AuxiliaryTaskList {
    list(): readonly {
        readonly id?: string;
    }[];
}
/** Operator override; `auto` is the default and the only normal setting. */
export type AuxiliaryDelegationOverride = 'auto' | 'official' | 'plugin';
/** Live status for diagnostics and the settings surface. */
export declare const auxiliaryDelegationStatus: {
    state: AuxiliaryDelegationState;
    override: AuxiliaryDelegationOverride;
    tasks: string[];
    missing: string[];
    migratedAt: string | null;
    /** Set the first time the delegation hook sees the service, for diagnosis. */
    hookAt: string | null;
    /** Official settings namespaces already written, so each task migrates once. */
    migrated: string[];
    migrationFailed: string | null;
    probe: null | {
        found: boolean;
        isObject: boolean;
        listType: string;
        taskCount: number | null;
        error: string | null;
    };
};
/** Reset the module state; used by tests and by a settings reload. */
export declare function resetAuxiliaryDelegationStatus(): void;
/**
 * Read the official service when the host provides one.
 * @param get - the Cordis context lookup, called with `strict: false`.
 * @returns the service, or undefined on hosts without the seam.
 */
export declare function auxiliaryServiceOf(get: (name: string, strict: false) => unknown): AuxiliaryTaskList | undefined;
/**
 * Read the declared task ids without contacting any provider.
 * @param service - the official service.
 * @returns declared ids; an unreadable list reads as empty.
 */
export declare function declaredTasksOf(service: AuxiliaryTaskList): string[];
/**
 * Decide who owns the three tasks.
 *
 * `auto` requires the service AND all three task declarations: a host that
 * `auto` withdraws as soon as the service exists. The task declarations are
 * NOT a usable condition: the shipped slot rows only register preferences
 * (`registerPreference(id.slice(16))`) and never declare a task themselves, so
 * on a base+web profile `list()` stays empty while the official naming chain
 * works. Requiring declarations would keep the plugin plane forever — and that
 * plane already fails on this host. Declarations are diagnostic only.
 * @param service - the official service, or undefined.
 * @param override - operator override from settings.
 * @returns the state plus what the official plane is missing.
 */
export declare function delegationStateOf(service: AuxiliaryTaskList | undefined, override?: AuxiliaryDelegationOverride): {
    state: AuxiliaryDelegationState;
    tasks: string[];
    missing: string[];
};
/** One official preference row to write during the one-time migration. */
export interface AuxiliaryMigrationWrite {
    /** Settings namespace, i.e. the official `auxiliary-model-<task>` row id. */
    readonly ns: string;
    /** The live value: a pinned pair plus an optional effort, or another official field. */
    readonly value: Record<string, unknown>;
}
/** The legacy plugin settings the migration reads. */
export interface LegacyAuxiliaryValues {
    readonly titleProvider?: string | undefined;
    readonly titleModel?: string | undefined;
    readonly titleReasoningEffort?: string | undefined;
    readonly autoReviewProvider?: string | undefined;
    readonly autoReviewModel?: string | undefined;
    readonly autoReviewReasoningEffort?: string | undefined;
    readonly timelineReportProvider?: string | undefined;
    readonly timelineReportModel?: string | undefined;
    readonly timelineReportReasoningEffort?: string | undefined;
}
/**
 * Turn the legacy per-task choices into official preference writes.
 *
 * Only explicit plugin-level pins migrate: a task that followed the deployment
 * default keeps following the official default, which is the same idea in the
 * official vocabulary.
 * @param settings - current Model Switch settings.
 * @returns one write per task that had an explicit pin.
 */
export declare function migrationWritesOf(settings: LegacyAuxiliaryValues): AuxiliaryMigrationWrite[];
/** The write function the host exposes for one settings namespace. */
export type AuxiliarySettingsUpdate = (ns: string, value: unknown) => Promise<void>;
/**
 * Write the migrated choices once and record the outcome.
 *
 * A failure never blocks the host: the tasks simply keep the official defaults
 * and the status carries the reason so the surface can say so once.
 * @param writes - the rows to write.
 * @param update - the host settings writer.
 * @returns true when every write succeeded.
 */
export declare function applyMigration(writes: readonly AuxiliaryMigrationWrite[], update: AuxiliarySettingsUpdate): Promise<boolean>;
/**
 * Hand one task's legacy pin over to the official preference row, at most once.
 *
 * Called from the withdrawing row itself, so each row only migrates its own
 * task. A host without the settings face, or a read that yields no pin, simply
 * leaves the official default in place: withdrawal must never fail because the
 * migration could not run.
 * @param ctx - the withdrawing row's context.
 * @param values - that row's legacy pin.
 */
/**
 * Hand the timeline report output budget to the official row.
 *
 * The official \`@deepseek-ai/dsh-timeline\` row owns \`reportMaxTokens\` in its own
 * settings namespace, so a budget the operator set here would otherwise be lost
 * and reports would silently shrink to the official default.
 * @param ctx - the withdrawing row's context.
 * @param maxTokens - the budget this plugin was applying.
 */
export declare function migrateTimelineBudget(ctx: Context, maxTokens: number): void;
export declare function migratePinFor(ctx: Context, values: LegacyAuxiliaryValues): void;
/**
 * Record one decision for diagnostics and for the settings surface.
 * @param decision - the state plus what is missing.
 */
export declare function noteDelegation(decision: {
    state: AuxiliaryDelegationState;
    tasks: string[];
    missing: string[];
}): void;
/**
 * Whether the official auxiliary-model row is declared and enabled in the loader tree.
 *
 * The row can be declared before its service is live (the RC.1 loader may finish
 * service registration after plugin rows run, and a hot bundle enable/disable
 * rewrites the tree). A row that delegates to the official plane must check both
 * the live service and this declaration so it never claims a naming slot the
 * official plane already owns or is about to own.
 * @param ctx - host context exposing the optional loader service.
 * @returns true when the official auxiliary-model row is present and enabled.
 */
export declare function hasOfficialAuxiliaryRow(ctx: Context): boolean;
/**
 * Convenience wrapper: read the service off a live context and decide.
 * @param ctx - host context.
 * @param override - operator override.
 */
export declare function delegationOf(ctx: Context, override?: AuxiliaryDelegationOverride): {
    state: AuxiliaryDelegationState;
    tasks: string[];
    missing: string[];
    service: AuxiliaryTaskList | undefined;
};
