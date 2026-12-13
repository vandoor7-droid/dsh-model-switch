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
    /**
     * The plan document written for that call, relative to the project root.
     *
     * Present only when a write actually landed: the objective names this path so
     * the model reads a file it can open, edit and hand on, while the seq stays as
     * the fallback for a deleted or unreadable document.
     */
    readonly path?: string;
}
/** What a plan-document write answers: the path it wrote, or why it could not. */
export interface PlanDocumentWrite {
    /** Project-relative path the objective should name, when the write landed. */
    readonly path?: string;
    /** Why nothing was written; a short, user-facing reason. */
    readonly reason?: string;
}
