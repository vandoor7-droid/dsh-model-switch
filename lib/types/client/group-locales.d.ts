/** `group-switch` namespace dictionaries: the composer group switcher. */
export declare const zh: {
    readonly 'trigger.aria': "切换配置组，当前 {group}";
    readonly 'trigger.title': "配置组";
    readonly 'menu.title': "配置组";
    readonly 'menu.empty': "这个供应商还没有可切换的配置组。";
    readonly 'menu.active': "当前";
    readonly 'menu.windowHint': "窗口 {window}";
    readonly 'menu.overThreshold': "需先压缩才能切换";
    readonly 'menu.noWindow': "该组没有压缩模型";
    readonly 'error.action': "切换失败：{message}";
    readonly 'error.rejected': "设置被拒绝，请重试";
};
export declare const en: {
    readonly 'trigger.aria': "Switch configuration group, current {group}";
    readonly 'trigger.title': "Group";
    readonly 'menu.title': "Configuration group";
    readonly 'menu.empty': "This provider has no switchable group yet.";
    readonly 'menu.active': "Current";
    readonly 'menu.windowHint': "window {window}";
    readonly 'menu.overThreshold': "Compact before switching";
    readonly 'menu.noWindow': "This group has no compaction model";
    readonly 'error.action': "Switch failed: {message}";
    readonly 'error.rejected': "The settings write was refused; try again";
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
        readonly 'menu.title': "配置组";
        readonly 'menu.empty': "这个供应商还没有可切换的配置组。";
        readonly 'menu.active': "当前";
        readonly 'menu.windowHint': "窗口 {window}";
        readonly 'menu.overThreshold': "需先压缩才能切换";
        readonly 'menu.noWindow': "该组没有压缩模型";
        readonly 'error.action': "切换失败：{message}";
        readonly 'error.rejected': "设置被拒绝，请重试";
    };
    en: {
        readonly 'trigger.aria': "Switch configuration group, current {group}";
        readonly 'trigger.title': "Group";
        readonly 'menu.title': "Configuration group";
        readonly 'menu.empty': "This provider has no switchable group yet.";
        readonly 'menu.active': "Current";
        readonly 'menu.windowHint': "window {window}";
        readonly 'menu.overThreshold': "Compact before switching";
        readonly 'menu.noWindow': "This group has no compaction model";
        readonly 'error.action': "Switch failed: {message}";
        readonly 'error.rejected': "The settings write was refused; try again";
    };
};
