/**
 * The shape the Plan Review card and the Host resolver share.
 *
 * Declared in its own dependency-free module so the browser half can import the
 * type without dragging the Host resolver (and its session-query service read)
 * into the client bundle.
 *
 * @module
 */
/** What the plan card needs to build a readable goal objective. */
export interface PlanEventPointer {
    /** Whether the logged plan can be read back by seq. */
    readonly readable: boolean;
    /** Seq of the newest plan call, present only when readable. */
    readonly seq?: number;
}
