import { describe, expect, it, vi } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import { AgentDefaultModelConfig } from '@deepseek-ai/dsh-agent-default-model'
import * as presets from '../src/preset-sync.js'
import ModelSwitchRuntime from '../src/index.js'

class TestSettings extends Service {
  constructor(ctx: Context) { super(ctx, 'settings') }
  configure(): () => void { return () => undefined }
}

describe('Host runtime integration', () => {
  it('keeps the runtime loading while a live preset is being remounted', async () => {
    const ctx = new Context()
    let release!: () => void
    const pending = new Promise<readonly string[]>(resolve => { release = () => resolve(['chat']) })
    const bridge = vi.spyOn(presets, 'bridgeAgentPresets').mockReturnValueOnce(pending)
    const fiber = ctx.plugin(ModelSwitchRuntime, {})
    let active = false
    const ready = Promise.resolve(fiber).then(() => { active = true })
    try {
      await vi.waitFor(() => expect(bridge).toHaveBeenCalledOnce())
      await new Promise(resolve => setTimeout(resolve, 0))
      expect(active).toBe(false)
      release()
      await ready
      expect(active).toBe(true)
    } finally {
      release()
      bridge.mockRestore()
      await fiber.dispose()
    }
  })

  it('boots the runtime, keeps the volatile settings and disposes cleanly', async () => {
    const ctx = new Context()
    const settingsFiber = ctx.plugin(TestSettings)
    await settingsFiber
    const mainFiber = ctx.plugin(AgentDefaultModelConfig, { provider: 'deepseek', model: 'chat' })
    await mainFiber
    const runtimeFiber = ctx.plugin(ModelSwitchRuntime, {
      subagentMode: 'fixed', subagentProvider: 'uninstalled', subagentModel: 'remember-me',
    })
    await runtimeFiber

    expect(ctx.modelSwitch.currentSettings()).toMatchObject({
      subagentMode: 'fixed', subagentProvider: 'uninstalled',
    })

    await runtimeFiber.dispose()
    expect(ctx.get('modelSwitch')).toBeUndefined()
    await mainFiber.dispose()
    await settingsFiber.dispose()
  })
})
