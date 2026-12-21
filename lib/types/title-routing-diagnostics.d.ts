/** Bounded metadata-only observations for session-title routing. */
export type TitleRoutingOutcome = 'routed' | 'same-route' | 'followed-session' | 'failed' | 'no-route';
export interface TitleRoutingEntry {
    readonly at: string;
    readonly sessionId: string | null;
    readonly main: {
        readonly provider: string;
        readonly model: string;
    };
    readonly source: 'group' | 'deployment' | 'policy' | 'session' | 'none';
    readonly groupId?: string;
    readonly to?: {
        readonly provider: string;
        readonly model: string;
    };
    readonly outcome: TitleRoutingOutcome;
    readonly detail?: string;
}
export declare const TITLE_ROUTING_HISTORY_LIMIT = 16;
export declare const titleRoutingStatus: {
    active: boolean;
    observed: number;
    routed: number;
    failed: number;
    last: TitleRoutingEntry[];
};
export declare function resetTitleRoutingStatus(): void;
export declare function recordTitleRoute(entry: Omit<TitleRoutingEntry, 'at'>): void;
