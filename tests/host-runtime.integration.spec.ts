import { describe, expect, it } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import { AgentDefaultModelConfig } from '@deepseek-ai/dsh-agent-default-model'
import ModelSwitchRuntime from '../src/index.js'

class TestSettings extends Service {
  constructor(ctx: Context) { super(ctx, 'settings') }
  configure(): () => void { return () => undefined }
}

describe('Host runtime integration', () => {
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
