/** `group-switch` namespace dictionaries: the composer group switcher. */

export const zh = {
  'trigger.aria': '切换配置组，当前 {group}',
  'trigger.title': '配置组',
  'menu.title': '配置组',
  'menu.empty': '这个供应商还没有可切换的配置组。',
  'menu.active': '当前',
  'menu.windowHint': '窗口 {window}',
  'menu.overThreshold': '需先压缩才能切换',
  'menu.noWindow': '该组没有压缩模型',
  'error.action': '切换失败：{message}',
  'error.rejected': '设置被拒绝，请重试',
} as const

export const en = {
  'trigger.aria': 'Switch configuration group, current {group}',
  'trigger.title': 'Group',
  'menu.title': 'Configuration group',
  'menu.empty': 'This provider has no switchable group yet.',
  'menu.active': 'Current',
  'menu.windowHint': 'window {window}',
  'menu.overThreshold': 'Compact before switching',
  'menu.noWindow': 'This group has no compaction model',
  'error.action': 'Switch failed: {message}',
  'error.rejected': 'The settings write was refused; try again',
} as const

export type GroupSwitchKey = keyof typeof zh

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'group-switch': GroupSwitchKey
  }
}

/** Locale bundle in the shape the slot registry expects. */
export const groupSwitchLocale = { zh, en }
