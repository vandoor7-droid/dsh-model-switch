/**
 * The model directory a session sees while it runs on a configuration group.
 *
 * The official model seat resolves a session's current selection through the
 * model catalog, so a group route has to advertise its main model for the seat
 * to show anything. This projection keeps that route out of the picker and
 * shows the source model instead:
 *
 * - twin groups are removed from the directory;
 * - the current and pending selections are rewritten to the group's source
 *   provider (the model id is the same on both sides);
 * - picking the group's source model again is mapped back to the route, so the
 *   session stays in its group.
 *
 * Everything else passes through untouched, and anything this module does not
 * recognise is left as it is: an unknown route stays visible, and a directory
 * whose snapshot is not shaped like the one the seat reads is never rewritten.
 * A deployment with no configured global group has nothing to project: its
 * directory's state, load and select are handed through without cloning or
 * mapping, so the official seat keeps its own snapshot identity and behaviour.
 *
 * @module
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
/**
 * Project every model directory the official `modelDirectories` service hands out.
 *
 * The service's `directoryFor` is decorated on the instance for the lifetime of
 * the effect and restored when it ends; the same directory always yields the
 * same wrapper, so consumers that memoize by identity keep working. A Host
 * without the service, or one whose directories are not shaped like the
 * official ones, is left alone.
 * @param ctx - the client context.
 * @param read - the stored global groups, as the settings form holds them.
 */
export declare function installModelDirectoryProjection(ctx: ClientContext, read: () => unknown): void;
