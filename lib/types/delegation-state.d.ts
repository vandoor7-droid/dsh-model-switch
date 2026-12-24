/**
 * The one word the client needs to know about delegation: who owns naming,
 * auto review and timeline reports right now.
 *
 * Kept in a dependency-free module so the settings projection (shared with the
 * client bundle) can read it without pulling in the host-only compat module.
 */
export type AuxiliaryDelegationPlane = 'official' | 'plugin';
/** Live plane, written by the host compat module on every decision. */
export declare const delegationPlane: {
    current: AuxiliaryDelegationPlane;
};
