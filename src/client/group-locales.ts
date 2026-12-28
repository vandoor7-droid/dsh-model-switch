/** `group-switch` namespace dictionaries: the composer group switcher and the sidebar panel. */

export const zh = {
  'trigger.aria': '切换配置组，当前 {group}',
  'trigger.title': '配置组',
  'trigger.titleModel': '配置组 {group} · {model}',
  'menu.title': '配置组',
  'menu.default': '自动（供应商默认组）',
  'menu.autoGroup': '自动（{group}）',
  'menu.empty': '还没有可切换的全局配置组。',
  'menu.active': '当前',
  'menu.effective': '有效窗口 {window}（主模型 {native} 经压缩模型收窄）',
  'menu.threshold': '触发线 {threshold}（{percent}%）',
  'menu.headroomAuto': '压缩预留 自动 {headroom}',
  'menu.headroomManual': '压缩预留 手动 {headroom}',
  'menu.headroomOfficial': '压缩预留 官方 {headroom}',
  'menu.overThreshold': '需先压缩才能切换',
  'menu.unavailable': '该组当前不可用',
  'menu.noWindow': '该组的模型窗口尚未就绪',
  'error.action': '切换失败：{message}',
  'error.rejected': '设置被拒绝，请重试',
  'error.blocked': '该组窗口已超出当前上下文，请先压缩',
  'error.unavailable': '该组当前不可用：{reason}',
} as const

export const en = {
  'trigger.aria': 'Switch configuration group, current {group}',
  'trigger.title': 'Group',
  'trigger.titleModel': 'Group {group} · {model}',
  'menu.title': 'Configuration group',
  'menu.default': 'Auto (provider group)',
  'menu.autoGroup': 'Auto ({group})',
  'menu.empty': 'No switchable global group yet.',
  'menu.active': 'Current',
  'menu.effective': 'effective window {window} (narrowed from main {native} by the compaction model)',
  'menu.threshold': 'trigger {threshold} ({percent}%)',
  'menu.headroomAuto': 'headroom auto {headroom}',
  'menu.headroomManual': 'headroom manual {headroom}',
  'menu.headroomOfficial': 'headroom official {headroom}',
  'menu.overThreshold': 'Compact before switching',
  'menu.unavailable': 'This group is unavailable right now',
  'menu.noWindow': 'This group cannot price its window yet',
  'error.action': 'Switch failed: {message}',
  'error.rejected': 'The settings write was refused; try again',
  'error.blocked': 'The group window is below the current context; compact first',
  'error.unavailable': 'This group is unavailable right now: {reason}',
} as const

export type GroupSwitchKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'group-switch': GroupSwitchKey
  }
}

/** Locale bundle in the shape the slot registry expects. */
export const groupSwitchLocale = { zh, en }
