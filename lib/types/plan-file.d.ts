/**
 * The plan document a reviewed Plan leaves in the project.
 *
 * A goal objective can point at the session log instead, but a log entry is not
 * an artifact: it cannot be opened, edited, diffed or handed to another session.
 * The document is written under the session workspace so the same relative path
 * resolves for the model (`read` resolves against its working directory), for the
 * user, and for any later session in that project.
 *
 * Every write is best-effort: a read-only workspace or a refused directory drops
 * the path and leaves the objective on its log pointer. Losing the file must
 * never lose the goal.
 *
 * @module
 */
/** Directory the plan documents live in, relative to the session workspace. */
export declare const PLAN_DIR = ".dsh/plan";
/**
 * File that keeps the plan directory out of git.
 *
 * One line (`*`) makes the whole directory invisible to `git status` without
 * touching the user's own `.gitignore` or `info/exclude`. Delete it to commit
 * plans instead.
 */
export declare const PLAN_IGNORE = ".dsh/.gitignore";
/** How many documents one project keeps; older ones are pruned on every write. */
export declare const PLAN_KEEP = 10;
/** Longest plan body a document carries; a longer body is refused, not clipped. */
export declare const PLAN_DOCUMENT_LIMIT: number;
/**
 * Local-time stamp of one write, precise to the second.
 *
 * Windows file names cannot carry `:`, so the time separator is `-`; the value
 * still sorts chronologically inside one directory.
 * @param at - the moment the plan was armed.
 * @returns `YYYYMMDD-HHmmss`.
 */
export declare function planStamp(at: Date): string;
/**
 * Short, file-name-safe form of a session id.
 *
 * The full id lives in the document header; the name only has to say which
 * session armed the goal, so the first eight characters of the uuid are enough
 * and keep the name readable.
 * @param sessionId - the owning session.
 * @returns eight characters, or `anon` when nothing usable is left.
 */
export declare function shortSessionId(sessionId: string): string;
/**
 * File name of one plan document.
 *
 * The timestamp comes first so a directory listing reads chronologically; the
 * session suffix says which session armed it.
 * @param input - write time and owning session.
 * @returns `plan_<YYYYMMDD-HHmmss>_<session>.md`.
 */
export declare function planFileName(input: {
    readonly at: Date;
    readonly sessionId: string;
}): string;
/** Everything one document states about itself. */
export interface PlanDocumentInput {
    readonly sessionId: string;
    readonly seq: number;
    readonly callId?: string | undefined;
    readonly at: Date;
    readonly plan: string;
}
/**
 * Render one document: a provenance header, then the plan verbatim.
 *
 * The header is an HTML comment so markdown renderers ignore it, while the model
 * and a human can both tell which logged call this file came from and whether the
 * body still matches what was approved (the digest is over the body alone).
 * @param input - the plan and its provenance.
 * @returns the file contents.
 */
export declare function renderPlanDocument(input: PlanDocumentInput): string;
/**
 * Keep only the newest documents of one directory.
 *
 * Best-effort by design: a lock or a permission error leaves the extra files in
 * place, because losing an old plan is worse than keeping one too many.
 * @param dir - the plan directory.
 * @param keep - how many documents to keep.
 */
export declare function prunePlanFiles(dir: string, keep?: number): void;
/** One written document: the relative path the objective names, and its home. */
export interface PlanDocumentRef {
    readonly path: string;
    readonly absolute: string;
}
/**
 * Write one plan document under a workspace.
 *
 * @param workspace - the session workspace root (absolute).
 * @param input - the plan and its provenance.
 * @returns the relative and absolute paths, or undefined when nothing was written.
 */
export declare function writePlanDocument(workspace: unknown, input: PlanDocumentInput): PlanDocumentRef | undefined;
/**
 * One free file name in a directory: the plain name, else `-2`, `-3`…
 * @param dir - the plan directory.
 * @param name - the preferred name.
 * @returns a name no file in `dir` uses.
 */
export declare function uniquePlanName(dir: string, name: string): string;
