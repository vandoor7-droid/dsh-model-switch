import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { LlmAdapter } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import OfficialSubagentRuntime, { type ResolvedSubagentStartRequest, type SubagentProvider, type SubagentRun } from '@deepseek-ai/dsh-subagent'
import * as SubagentSpawn from '@deepseek-ai/dsh-subagent-spawn-in-process'
import profileSubagentRuntime from '../src/subagent-runtime.js'
import type { Config } from '../src/host-settings.js'
import type { ModelSelection } from '../src/capabilities.js'

let ctx: Context | undefined
/**
 * Absolute on every platform: the 0.3.0 session header validator rejects a
 * relative or drive-letter path on a POSIX runner, so the root is derived
 * from the OS temp directory instead of naming one machine.
 */
const LAB_TEST_ROOT = join(tmpdir(), 'subagent-route-stop', 'tests')

afterEach(async () => {
  await ctx?.fiber.dispose()
  ctx = undefined
})

class TestModelSwitch extends Service {
  static inject = []
  settings: Config = { subagentMode: 'follow-main' }
  constructor(context: Context) { super(context, 'modelSwitch') }
  currentSettings(): Config { return { ...this.settings } }
}

/**
 * 0.3.0 resolves a local child's routed model against the LLM registry before
 * creating it; core routing accepts unlisted model ids, so an adapter that
 * advertises no catalog entry still resolves the fixed route.
 */
class RouteCatalogAdapter extends LlmAdapter {
  async *stream(): AsyncIterable<never> {}
}

/** The service composition, its loop factory, then the official Subagent service. */
async function loadComposition(): Promise<Context> {
  const context = new Context()
  ctx = context
  await mkdir(LAB_TEST_ROOT, { recursive: true })
  await mountAgentLoopTestDependencies(context, { workingDirectory: true })
  await context.plugin(AgentLoop, {})
  await context.plugin(TestModelSwitch)
  await context.plugin(OfficialSubagentRuntime)
  return context
}

/** Start one live parent Agent through the 0.3.0 creation seam. */
async function createParent(context: Context, route?: ModelSelection): Promise<Agent> {
  const handle = await context.agents.create({
    sessionId: SessionId('parent'),
    ...(route === undefined ? {} : { agentOptions: route }),
    meta: { cwd: LAB_TEST_ROOT },
  })
  return handle.agent
}

async function registerCapture(context: Context, provider: Omit<SubagentProvider, 'name'>): Promise<void> {
  const plugin = Object.assign((pluginContext: Context) => {
    pluginContext.subagents.registerProvider({ ...provider, name: 'capture' })
  }, { inject: ['subagents'] })
  await context.plugin(plugin)
}

function successfulRun(_request: ResolvedSubagentStartRequest): SubagentRun {
  return {
    id: SessionId('one-shot-child') as never,
    result: Promise.resolve({ stopReason: 'completed', output: [] }),
    dispose: async () => {},
  }
}

const routingCapabilities = { agentOptions: true, agentPreset: false, outputSchema: false, depthLimit: false }
const processWorkerCapabilities = { agentOptions: false, agentPreset: false, outputSchema: false, depthLimit: false }

/** One activation on the surviving official start entry. */
function activationOf(parent: Agent, provider = 'capture', agentOptions?: Record<string, unknown>) {
  return {
    provider,
    label: 'route me',
    delivery: 'caller' as const,
    signal: new AbortController().signal,
    prompt: [{ type: 'text' as const, text: 'route me' }],
    parent,
    ...(agentOptions === undefined ? {} : { agentOptions }),
  }
}

describe('official Subagent route adapter', () => {
  it('does not inject a route when Default Subagent is unset', async () => {
    const context = await loadComposition()
    await context.plugin(profileSubagentRuntime)
    expect(context.subagents).toBeInstanceOf(OfficialSubagentRuntime)
    expect(typeof context.subagents.interrupt).toBe('function')

    let observed: ResolvedSubagentStartRequest | undefined
    await registerCapture(context, {
      capabilities: routingCapabilities,
      inheritsParentContext: false,
      start: async (request) => { observed = request; return successfulRun(request) },
    })
    const parent = await createParent(context, { provider: 'parent-provider', model: 'parent-model' })
    await context.subagents.startActivation(activationOf(parent))
    expect(observed?.agentOptions).toBeUndefined()
  })

  it('injects a fixed Default Subagent route before the official descriptor is created', async () => {
    const context = await loadComposition()
    await context.plugin(profileSubagentRuntime)
    ;(context.modelSwitch as unknown as TestModelSwitch).settings = {
      subagentMode: 'fixed', subagentProvider: 'fixed-provider', subagentModel: 'fixed-model',
    }
    let observed: ResolvedSubagentStartRequest | undefined
    await registerCapture(context, {
      capabilities: routingCapabilities,
      inheritsParentContext: false,
      start: async (request) => { observed = request; return successfulRun(request) },
    })
    const parent = await createParent(context, { provider: 'parent-provider', model: 'parent-model' })
    await context.subagents.startActivation(activationOf(parent))
    expect(observed?.agentOptions).toMatchObject({ provider: 'fixed-provider', model: 'fixed-model' })
  })

  it('keeps the official service and its public stop surface through adapter install/unload', async () => {
    const context = await loadComposition()
    const binding = context.subagents.typertRemote
    expect(context.subagents).toBeInstanceOf(OfficialSubagentRuntime)
    expect(typeof context.subagents.resolveMaxDepth).toBe('function')
    expect(typeof context.subagents.interrupt).toBe('function')
    expect(typeof context.subagents.interruptByUser).toBe('function')
    expect(binding?.serviceKey).toBe('subagents')
    expect(context.subagents.resolveMaxDepth('provider-managed')).toBeUndefined()
    expect(context.subagents.resolveMaxDepth(3)).toBe(3)
    expect(context.subagents.resolveMaxDepth()).toBe(1)
    const adapter = await context.plugin(profileSubagentRuntime)
    expect(context.subagents.typertRemote?.serviceKey).toBe(binding?.serviceKey)
    await adapter.dispose()
    expect(typeof context.subagents.interrupt).toBe('function')
    expect(context.subagents.typertRemote?.serviceKey).toBe(binding?.serviceKey)
  })

  it('lets an explicit provider and model override fixed policy', async () => {
    const context = await loadComposition()
    await context.plugin(profileSubagentRuntime)
    ;(context.modelSwitch as unknown as TestModelSwitch).settings = {
      subagentMode: 'fixed', subagentProvider: 'fixed-provider', subagentModel: 'fixed-model',
    }
    let observed: ResolvedSubagentStartRequest | undefined
    await registerCapture(context, {
      capabilities: routingCapabilities,
      inheritsParentContext: false,
      start: async (request) => { observed = request; return successfulRun(request) },
    })
    const parent = await createParent(context, { provider: 'parent-provider', model: 'parent-model' })
    await context.subagents.startActivation(activationOf(parent, 'capture', {
      provider: 'workflow-provider', model: 'workflow-model', maxTokens: 123,
    }))
    expect(observed?.agentOptions).toMatchObject({ provider: 'workflow-provider', model: 'workflow-model', maxTokens: 123 })
  })

  it('does not inject a Native route into one-shot process workers', async () => {
    const context = await loadComposition()
    await context.plugin(profileSubagentRuntime)
    let observed: ResolvedSubagentStartRequest | undefined
    await registerCapture(context, {
      capabilities: processWorkerCapabilities,
      inheritsParentContext: false,
      start: async (request) => { observed = request; return successfulRun(request) },
    })
    const parent = await createParent(context, { provider: 'parent-provider', model: 'parent-model' })
    await context.subagents.startActivation(activationOf(parent))
    expect(observed?.agentOptions).toBeUndefined()
  })

  it('routes a continuable child before official descriptor and Agent creation', async () => {
    const context = await loadComposition()
    context.llm.registerAdapter(['fixed-provider'], new RouteCatalogAdapter())
    await context.plugin(profileSubagentRuntime)
    await context.plugin(SubagentSpawn, { providerName: 'spawn' })
    const parent = await createParent(context, { provider: 'parent-provider', model: 'parent-model' })
    ;(context.modelSwitch as unknown as TestModelSwitch).settings = {
      subagentMode: 'fixed', subagentProvider: 'fixed-provider', subagentModel: 'fixed-model',
    }
    const started = await context.subagents.startActivation(activationOf(parent, 'spawn'))
    expect(context.agents.get(started.childId)?.options).toMatchObject({ provider: 'fixed-provider', model: 'fixed-model' })
  })
})
