import type { Context as ClientContext } from '@deepseek-ai/cordis';
import { type ModelSwitchLocaleKey } from './locales.js';
import { type GroupSwitchKey } from './group-locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        'settings.model-switch': ModelSwitchLocaleKey;
        'group-switch': GroupSwitchKey;
    }
}
export declare const name = "dsh-model-switch-client";
export declare const inject: string[];
export declare function apply(ctx: ClientContext): void;
