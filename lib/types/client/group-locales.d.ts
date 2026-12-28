/** `group-switch` namespace dictionaries: the composer group switcher and the sidebar panel. */
export declare const zh: {
    readonly 'trigger.aria': "切换配置组，当前 {group}";
    readonly 'trigger.title': "配置组";
    readonly 'trigger.titleModel': "配置组 {group} · {model}";
    readonly 'menu.title': "配置组";
    readonly 'menu.default': "自动（供应商默认组）";
    readonly 'menu.autoGroup': "自动（{group}）";
    readonly 'menu.empty': "还没有可切换的全局配置组。";
    readonly 'menu.active': "当前";
    readonly 'menu.effective': "有效窗口 {window}（主模型 {native} 经压缩模型收窄）";
    readonly 'menu.threshold': "触发线 {threshold}（{percent}%）";
    readonly 'menu.headroomAuto': "压缩预留 自动 {headroom}";
    readonly 'menu.headroomManual': "压缩预留 手动 {headroom}";
    readonly 'menu.headroomOfficial': "压缩预留 官方 {headroom}";
    readonly 'menu.overThreshold': "需先压缩才能切换";
    readonly 'menu.unavailable': "该组当前不可用";
    readonly 'menu.noWindow': "该组的模型窗口尚未就绪";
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
    readonly 'menu.default': "Auto (provider group)";
    readonly 'menu.autoGroup': "Auto ({group})";
    readonly 'menu.empty': "No switchable global group yet.";
    readonly 'menu.active': "Current";
    readonly 'menu.effective': "effective window {window} (narrowed from main {native} by the compaction model)";
    readonly 'menu.threshold': "trigger {threshold} ({percent}%)";
    readonly 'menu.headroomAuto': "headroom auto {headroom}";
    readonly 'menu.headroomManual': "headroom manual {headroom}";
    readonly 'menu.headroomOfficial': "headroom official {headroom}";
    readonly 'menu.overThreshold': "Compact before switching";
    readonly 'menu.unavailable': "This group is unavailable right now";
    readonly 'menu.noWindow': "This group cannot price its window yet";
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
        readonly 'menu.default': "自动（供应商默认组）";
        readonly 'menu.autoGroup': "自动（{group}）";
        readonly 'menu.empty': "还没有可切换的全局配置组。";
        readonly 'menu.active': "当前";
        readonly 'menu.effective': "有效窗口 {window}（主模型 {native} 经压缩模型收窄）";
        readonly 'menu.threshold': "触发线 {threshold}（{percent}%）";
        readonly 'menu.headroomAuto': "压缩预留 自动 {headroom}";
        readonly 'menu.headroomManual': "压缩预留 手动 {headroom}";
        readonly 'menu.headroomOfficial': "压缩预留 官方 {headroom}";
        readonly 'menu.overThreshold': "需先压缩才能切换";
        readonly 'menu.unavailable': "该组当前不可用";
        readonly 'menu.noWindow': "该组的模型窗口尚未就绪";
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
        readonly 'menu.default': "Auto (provider group)";
        readonly 'menu.autoGroup': "Auto ({group})";
        readonly 'menu.empty': "No switchable global group yet.";
        readonly 'menu.active': "Current";
        readonly 'menu.effective': "effective window {window} (narrowed from main {native} by the compaction model)";
        readonly 'menu.threshold': "trigger {threshold} ({percent}%)";
        readonly 'menu.headroomAuto': "headroom auto {headroom}";
        readonly 'menu.headroomManual': "headroom manual {headroom}";
        readonly 'menu.headroomOfficial': "headroom official {headroom}";
        readonly 'menu.overThreshold': "Compact before switching";
        readonly 'menu.unavailable': "This group is unavailable right now";
        readonly 'menu.noWindow': "This group cannot price its window yet";
        readonly 'error.action': "Switch failed: {message}";
        readonly 'error.rejected': "The settings write was refused; try again";
        readonly 'error.blocked': "The group window is below the current context; compact first";
        readonly 'error.unavailable': "This group is unavailable right now: {reason}";
    };
};
