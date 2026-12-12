/** `group-switch` namespace dictionaries: the composer group switcher and the sidebar panel. */
export declare const zh: {
    readonly 'trigger.aria': "切换配置组，当前 {group}";
    readonly 'trigger.title': "配置组";
    readonly 'trigger.titleModel': "配置组 {group} · {model}";
    readonly 'menu.title': "配置组";
    readonly 'menu.default': "默认（供应商默认组）";
    readonly 'menu.empty': "还没有可切换的全局配置组。";
    readonly 'menu.active': "当前";
    readonly 'menu.windowHint': "窗口 {window}";
    readonly 'menu.overThreshold': "需先压缩才能切换";
    readonly 'menu.unavailable': "该组当前不可用";
    readonly 'error.action': "切换失败：{message}";
    readonly 'error.rejected': "设置被拒绝，请重试";
    readonly 'error.blocked': "该组窗口已超出当前上下文，请先压缩";
    readonly 'error.unavailable': "该组当前不可用：{reason}";
};
export declare const en: {
    readonly 'trigger.aria': "Switch configuration group, current {group}";
    readonly 'trigger.title': "Group";
    readonly 'trigger.titleModel': "Group {group} · {model}";
    readonly 'menu.title': "Configuration group";
    readonly 'menu.default': "Default (provider group)";
    readonly 'menu.empty': "No switchable global group yet.";
    readonly 'menu.active': "Current";
    readonly 'menu.windowHint': "window {window}";
    readonly 'menu.overThreshold': "Compact before switching";
    readonly 'menu.unavailable': "This group is unavailable right now";
    readonly 'error.action': "Switch failed: {message}";
    readonly 'error.rejected': "The settings write was refused; try again";
    readonly 'error.blocked': "The group window is below the current context; compact first";
    readonly 'error.unavailable': "This group is unavailable right now: {reason}";
};
export type GroupSwitchKey = keyof typeof zh;
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        'group-switch': GroupSwitchKey;
    }
}
/** Locale bundle in the shape the slot registry expects. */
export declare const groupSwitchLocale: {
    zh: {
        readonly 'trigger.aria': "切换配置组，当前 {group}";
        readonly 'trigger.title': "配置组";
        readonly 'trigger.titleModel': "配置组 {group} · {model}";
        readonly 'menu.title': "配置组";
        readonly 'menu.default': "默认（供应商默认组）";
        readonly 'menu.empty': "还没有可切换的全局配置组。";
        readonly 'menu.active': "当前";
        readonly 'menu.windowHint': "窗口 {window}";
        readonly 'menu.overThreshold': "需先压缩才能切换";
        readonly 'menu.unavailable': "该组当前不可用";
        readonly 'error.action': "切换失败：{message}";
        readonly 'error.rejected': "设置被拒绝，请重试";
        readonly 'error.blocked': "该组窗口已超出当前上下文，请先压缩";
        readonly 'error.unavailable': "该组当前不可用：{reason}";
    };
    en: {
        readonly 'trigger.aria': "Switch configuration group, current {group}";
        readonly 'trigger.title': "Group";
        readonly 'trigger.titleModel': "Group {group} · {model}";
        readonly 'menu.title': "Configuration group";
        readonly 'menu.default': "Default (provider group)";
        readonly 'menu.empty': "No switchable global group yet.";
        readonly 'menu.active': "Current";
        readonly 'menu.windowHint': "window {window}";
        readonly 'menu.overThreshold': "Compact before switching";
        readonly 'menu.unavailable': "This group is unavailable right now";
        readonly 'error.action': "Switch failed: {message}";
        readonly 'error.rejected': "The settings write was refused; try again";
        readonly 'error.blocked': "The group window is below the current context; compact first";
        readonly 'error.unavailable': "This group is unavailable right now: {reason}";
    };
};
