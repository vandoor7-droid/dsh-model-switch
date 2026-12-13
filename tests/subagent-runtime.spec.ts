import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { Session } from '@deepseek-ai/dsh-session'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import OfficialSubagentRuntime, { type SubagentStartRequest } from '@deepseek-ai/dsh-subagent'
import {
  installSubagentDiscoveryHint,
  ModelSwitchSubagentRuntime,
  routeSubagentRequest,
  subagentDiscoveryFooter,
  subagentRuntimeInject,
  type SubagentActivationSpecLike,
} from '../src/subagent-runtime.js'

const restorers: (() => void)[] = []

afterEach(() => {
  vi.restoreAllMocks()
  for (const restore of restorers.splice(0)) restore()
})

function request(agentOptions?: { provider?: string; model?: string; reasoningEffort?: ReturnType<typeof ReasoningEffortId>; maxTokens?: number }) {
  return {
    parent: { options: {}, session: { requestHeader: () => undefined } },
    ...(agentOptions === undefined ? {} : { agentOptions }),
  } as never
}

describe('routeSubagentRequest', () => {
  it('injects the delegating session route when the spawn names none', () => {
    const routed = routeSubagentRequest(
      request(),
      { provider: 'fixed-provider', model: 'fixed-model', reasoningEffort: 'high' },
    )
    expect(routed.agentOptions).toEqual({
      provider: 'fixed-provider',
      model: 'fixed-model',
      reasoningEffort: ReasoningEffortId('high'),
    })
  })

  it('omits the effort when the resolved route carries none', () => {
    const routed = routeSubagentRequest(request(), { provider: 'p', model: 'm' })
    expect(routed.agentOptions).toEqual({ provider: 'p', model: 'm' })
    expect(Object.prototype.hasOwnProperty.call(routed.agentOptions, 'reasoningEffort')).toBe(false)
  })

  it('returns the request untouched when the session resolved no route', () => {
    const spawn = request()
    expect(routeSubagentRequest(spawn, undefined)).toBe(spawn)
  })

  it('never overrides a spawn that already names a route', () => {
    const spawn = request({ provider: 'named-provider', model: 'named-model', reasoningEffort: ReasoningEffortId('low') })
    expect(routeSubagentRequest(spawn, { provider: 'fixed-provider', model: 'fixed-model', reasoningEffort: 'high' })).toBe(spawn)
  })

  it('leaves an effort-only spawn unchanged so official inherit can fill provider and model', () => {
    const spawn = request({ reasoningEffort: ReasoningEffortId('low') })
    expect(routeSubagentRequest(spawn, { provider: 'p', model: 'm' })).toBe(spawn)
  })

  it('leaves a partial spawn unchanged so official inherit can fill it', () => {
    expect(routeSubagentRequest(request({ provider: 'only-provider' }), { provider: 'p', model: 'm' }).agentOptions)
      .toEqual({ provider: 'only-provider' })
  })

  it('keeps unrelated spawn options and the parent by identity', () => {
    const spawn = { parent: { options: {}, session: { requestHeader: () => undefined } }, agentOptions: { maxTokens: 123 } } as never
    const routed = routeSubagentRequest(spawn, { provider: 'p', model: 'm' })
    expect(routed.agentOptions).toEqual({ maxTokens: 123, provider: 'p', model: 'm' })
    expect(routed.parent).toBe((spawn as { parent: unknown }).parent)
  })
})

/** What one delegating session reports through the public route reads. */
function sessionOf(provider?: string): Session {
  return {
    requestContext: () => provider === undefined ? undefined : { provider, model: 'session-model' },
    requestHeader: () => undefined,
  } as unknown as Session
}

/** A spawn whose parent is the given session, mirroring the official start request shape. */
function spawnOf(session: Session, agentOptions?: Record<string, unknown>): SubagentStartRequest {
  return {
    parent: { options: {}, session },
    ...(agentOptions === undefined ? {} : { agentOptions }),
  } as unknown as SubagentStartRequest
}

interface ProviderStub {
  readonly capabilities: { readonly agentOptions: boolean }
}

/**
 * A runtime instance wired to a structural bench instead of a mounted profile.
 *
 * The official `start()` is stubbed on the prototype so each test observes the
 * routed request the adapter hands the official runtime, without mounting the
 * real descriptor machinery.
 */
function runtimeBench(options: {
  settings: Record<string, unknown>
  providers?: Record<string, ProviderStub | undefined>
}) {
  const started: Array<{ name: string; request: SubagentStartRequest }> = []
  // DSH 0.3.0's official service no longer declares `start`; the deprecated
  // subclass still mirrors that pre-0.3.0 entry, so the bench installs it
  // structurally for the call and restores the prototype afterwards.
  const prototype = OfficialSubagentRuntime.prototype as unknown as Record<string, unknown>
  const savedStart = Object.getOwnPropertyDescriptor(prototype, 'start')
  Object.defineProperty(prototype, 'start', {
    configurable: true,
    writable: true,
    value: async (name: string, req: SubagentStartRequest) => {
      started.push({ name, request: req })
      return {} as never
    },
  })
  restorers.push(() => {
    if (savedStart === undefined) Reflect.deleteProperty(prototype, 'start')
    else Object.defineProperty(prototype, 'start', savedStart)
  })
  const ctx = {
    get: () => undefined,
    subagents: { getProvider: (name: string) => options.providers?.[name] },
    modelSwitch: { currentSettings: () => ({ ...options.settings }) },
  }
  const runtime = Object.create(ModelSwitchSubagentRuntime.prototype) as ModelSwitchSubagentRuntime
  Reflect.set(runtime, 'ctx', ctx as unknown as Context)
  return { runtime, started }
}

const routedProvider: ProviderStub = { capabilities: { agentOptions: true } }
const processWorker: ProviderStub = { capabilities: { agentOptions: false } }

describe('ModelSwitchSubagentRuntime per-spawn routing', () => {
  it('routes two delegating sessions on different providers through their own route', async () => {
    const { runtime, started } = runtimeBench({
      settings: {
        subagentMode: 'fixed',
        subagentProvider: 'flat-provider',
        subagentModel: 'flat-model',
        providerGroups: { codex: { subagentProvider: 'grok', subagentModel: 'grok-fast', subagentReasoningEffort: 'low' } },
      },
      providers: { capture: routedProvider },
    })
    await runtime.start('capture', spawnOf(sessionOf('codex')))
    await runtime.start('capture', spawnOf(sessionOf('deepseek')))
    expect(started[0]?.request.agentOptions).toEqual({ provider: 'grok', model: 'grok-fast', reasoningEffort: ReasoningEffortId('low') })
    expect(started[1]?.request.agentOptions).toEqual({ provider: 'flat-provider', model: 'flat-model' })
  })

  it('falls back to the fixed flat pair only in fixed mode', async () => {
    const fixed = runtimeBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    await fixed.runtime.start('capture', spawnOf(sessionOf('provider-without-group')))
    expect(fixed.started[0]?.request.agentOptions).toEqual({ provider: 'flat-provider', model: 'flat-model' })

    const follow = runtimeBench({
      settings: { subagentMode: 'follow-main', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    await follow.runtime.start('capture', spawnOf(sessionOf('provider-without-group')))
    expect(follow.started[0]?.request.agentOptions).toBeUndefined()
  })

  it('never overrides a spawn that already names a route', async () => {
    const { runtime, started } = runtimeBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    const named = spawnOf(sessionOf('codex'), { provider: 'workflow-provider', model: 'workflow-model', maxTokens: 123 })
    await runtime.start('capture', named)
    expect(started[0]?.request.agentOptions).toEqual({ provider: 'workflow-provider', model: 'workflow-model', maxTokens: 123 })
  })

  it('never reinterprets a provider whose capabilities reject agent options', async () => {
    const { runtime, started } = runtimeBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: processWorker },
    })
    const spawn = spawnOf(sessionOf('codex'))
    await runtime.start('capture', spawn)
    expect(started[0]?.request.agentOptions).toBeUndefined()
  })

  it('falls back to the fixed flat default when the session reports no provider', async () => {
    const { runtime, started } = runtimeBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    await runtime.start('capture', spawnOf(sessionOf(undefined)))
    expect(started[0]?.request.agentOptions).toEqual({ provider: 'flat-provider', model: 'flat-model' })
  })
})

/** One 0.2.1 activation spec, mirroring the published shape. */
function activationSpecOf(session: Session, agentOptions?: Record<string, unknown>): SubagentActivationSpecLike {
  return {
    provider: 'capture',
    label: 'child-label',
    request: {
      parent: { options: {}, session },
      ...(agentOptions === undefined ? {} : { agentOptions }),
    },
    signal: new AbortController().signal,
    delivery: 'parent',
  } as unknown as SubagentActivationSpecLike
}

/**
 * A runtime instance wired to the activation line.
 *
 * The official `startActivation` is replaced on the prototype for the test and
 * restored afterwards; the adapter's delegation is observed through the
 * recorded specs.
 */
function activationBench(options: {
  settings: Record<string, unknown>
  providers?: Record<string, ProviderStub | undefined>
}) {
  const started: SubagentActivationSpecLike[] = []
  const prototype = OfficialSubagentRuntime.prototype as unknown as Record<string, unknown>
  const saved = prototype.startActivation
  prototype.startActivation = async function (spec: SubagentActivationSpecLike) {
    started.push(spec)
    return { childId: 'child' }
  }
  restorers.push(() => {
    if (saved === undefined) delete prototype.startActivation
    else prototype.startActivation = saved
  })
  const ctx = {
    get: () => undefined,
    subagents: { getProvider: (name: string) => options.providers?.[name] },
    modelSwitch: { currentSettings: () => ({ ...options.settings }) },
  }
  const runtime = Object.create(ModelSwitchSubagentRuntime.prototype) as ModelSwitchSubagentRuntime
  Reflect.set(runtime, 'ctx', ctx as unknown as Context)
  return { runtime, started }
}

describe('ModelSwitchSubagentRuntime activation line (0.2.1+)', () => {
  it('routes one activation through the delegating session group', async () => {
    const { runtime, started } = activationBench({
      settings: {
        providerGroups: { codex: { subagentProvider: 'grok', subagentModel: 'grok-fast', subagentReasoningEffort: 'low' } },
      },
      providers: { capture: routedProvider },
    })
    const spec = activationSpecOf(sessionOf('codex'))
    await runtime.startActivation(spec)
    expect(started).toHaveLength(1)
    expect(started[0]?.request.agentOptions).toEqual({ provider: 'grok', model: 'grok-fast', reasoningEffort: ReasoningEffortId('low') })
    // Every other spec field passes through untouched.
    expect(started[0]?.provider).toBe('capture')
    expect(started[0]?.label).toBe('child-label')
    expect(started[0]?.delivery).toBe('parent')
    expect(started[0]?.signal).toBe(spec.signal)
  })

  it('falls back to the fixed flat pair and follows the session in follow-main mode', async () => {
    const fixed = activationBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    await fixed.runtime.startActivation(activationSpecOf(sessionOf('provider-without-group')))
    expect(fixed.started[0]?.request.agentOptions).toEqual({ provider: 'flat-provider', model: 'flat-model' })

    const follow = activationBench({
      settings: { subagentMode: 'follow-main', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    await follow.runtime.startActivation(activationSpecOf(sessionOf('provider-without-group')))
    expect(follow.started[0]?.request.agentOptions).toBeUndefined()
  })

  it('never overrides a spec that already names its route', async () => {
    const { runtime, started } = activationBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: routedProvider },
    })
    await runtime.startActivation(activationSpecOf(sessionOf('codex'), {
      provider: 'workflow-provider', model: 'workflow-model', maxTokens: 123,
    }))
    expect(started[0]?.request.agentOptions).toEqual({ provider: 'workflow-provider', model: 'workflow-model', maxTokens: 123 })
  })

  it('never reinterprets a provider that rejects agent options', async () => {
    const { runtime, started } = activationBench({
      settings: { subagentMode: 'fixed', subagentProvider: 'flat-provider', subagentModel: 'flat-model' },
      providers: { capture: processWorker },
    })
    await runtime.startActivation(activationSpecOf(sessionOf('codex')))
    expect(started[0]?.request.agentOptions).toBeUndefined()
  })
})

describe('ModelSwitchSubagentRuntime mounted dependencies', () => {
  // The mounted class's static `inject` replaces the base class's list rather
  // than merging with it. DSH 0.2.1 declares `workingDirectory` on the official
  // runtime and reads it on every activation; omitting it made every delegation
  // fail with `cannot get property "workingDirectory" without inject`.
  it('repeats every dependency the official runtime declares', () => {
    expect(subagentRuntimeInject(['workingDirectory'])).toEqual(['workingDirectory', 'modelSwitch'])
  })

  it('keeps the route surface when the official runtime declares nothing', () => {
    expect(subagentRuntimeInject(undefined)).toEqual(['modelSwitch'])
    expect(subagentRuntimeInject([])).toEqual(['modelSwitch'])
  })

  it('does not duplicate a dependency both sides name', () => {
    expect(subagentRuntimeInject(['modelSwitch', 'workingDirectory'])).toEqual(['modelSwitch', 'workingDirectory'])
  })

  it('mounts with the installed runtime\'s own list plus the route surface', () => {
    const declared = (OfficialSubagentRuntime as unknown as { inject?: readonly string[] }).inject ?? []
    expect(ModelSwitchSubagentRuntime.inject).toEqual(subagentRuntimeInject(declared))
    expect(ModelSwitchSubagentRuntime.inject).toContain('modelSwitch')
  })
})

describe('subagentDiscoveryFooter', () => {
  it('states official inherit when no route is pinned', () => {
    expect(subagentDiscoveryFooter(undefined, false))
      .toBe('Default route for spawns that name no provider/model (Model Switch): official inherit (nothing pinned).')
  })

  it('names the provider group pin as the source', () => {
    expect(subagentDiscoveryFooter({ provider: 'apigoto', model: 'mimo-v2.6-pro' }, true))
      .toBe('Default route for spawns that name no provider/model (Model Switch, provider group pin): apigoto/mimo-v2.6-pro')
  })

  it('names the fixed card as the source', () => {
    expect(subagentDiscoveryFooter({ provider: 'xiaomi', model: 'mimo-v2.6-flash' }, false))
      .toBe('Default route for spawns that name no provider/model (Model Switch, fixed card): xiaomi/mimo-v2.6-flash')
  })

  it('carries the effort when the route has one', () => {
    expect(subagentDiscoveryFooter({ provider: 'apigoto', model: 'mimo-v2.6-pro', reasoningEffort: 'high' }, true))
      .toBe('Default route for spawns that name no provider/model (Model Switch, provider group pin): apigoto/mimo-v2.6-pro, effort high')
  })
})

/** Minimal context face the discovery hint reads; nothing else is touched. */
function discoveryContext(options: {
  tools?: { get: (name: string) => unknown }
  modelSwitch?: { currentSettings: () => unknown }
}): { get: (name: string) => unknown; on: (event: string, listener: () => void) => () => void; emit: () => void } {
  const listeners: Array<() => void> = []
  return {
    get: (name: string) => name === 'tools' ? options.tools : name === 'modelSwitch' ? options.modelSwitch : undefined,
    on: (_event: string, listener: () => void) => { listeners.push(listener); return () => {} },
    emit: () => { for (const listener of [...listeners]) listener() },
  }
}

const discoveryExec = (provider?: string): { agent: { session: Session } } => ({
  agent: { session: sessionOf(provider) },
})

describe('installSubagentDiscoveryHint', () => {
  it('appends the effective group route and restores the official execute on dispose', async () => {
    const definition = { execute: async () => 'provider list' }
    const settings = {
      subagentMode: 'follow-main',
      providerGroups: { apigoto: { provider: 'apigoto', subagentProvider: 'apigoto', subagentModel: 'mimo-v2.6-pro' } },
    }
    const ctx = discoveryContext({
      tools: { get: name => name === 'list_subagent_models' ? definition : undefined },
      modelSwitch: { currentSettings: () => settings },
    })
    const dispose = installSubagentDiscoveryHint(ctx as never)
    const output = await definition.execute({}, discoveryExec('apigoto'))
    expect(output).toBe('provider list\nDefault route for spawns that name no provider/model (Model Switch, provider group pin): apigoto/mimo-v2.6-pro')
    dispose()
    expect(await definition.execute({}, discoveryExec('apigoto'))).toBe('provider list')
  })

  it('appends the fixed-card route when no group pins the session provider', async () => {
    const definition = { execute: async () => 'provider list' }
    const settings = { subagentMode: 'fixed', subagentProvider: 'xiaomi', subagentModel: 'mimo-v2.6-flash' }
    const ctx = discoveryContext({
      tools: { get: name => name === 'list_subagent_models' ? definition : undefined },
      modelSwitch: { currentSettings: () => settings },
    })
    const dispose = installSubagentDiscoveryHint(ctx as never)
    const output = await definition.execute({}, discoveryExec('apigoto'))
    expect(output).toBe('provider list\nDefault route for spawns that name no provider/model (Model Switch, fixed card): xiaomi/mimo-v2.6-flash')
    dispose()
  })

  it('states official inherit when nothing is pinned', async () => {
    const definition = { execute: async () => 'provider list' }
    const ctx = discoveryContext({
      tools: { get: name => name === 'list_subagent_models' ? definition : undefined },
      modelSwitch: { currentSettings: () => ({ subagentMode: 'follow-main' }) },
    })
    const dispose = installSubagentDiscoveryHint(ctx as never)
    const output = await definition.execute({}, discoveryExec('apigoto'))
    expect(output).toBe('provider list\nDefault route for spawns that name no provider/model (Model Switch): official inherit (nothing pinned).')
    dispose()
  })

  it('passes non-string results through untouched', async () => {
    const definition = { execute: async () => 42 as unknown }
    const ctx = discoveryContext({ tools: { get: name => name === 'list_subagent_models' ? definition : undefined } })
    const dispose = installSubagentDiscoveryHint(ctx as never)
    expect(await definition.execute({}, discoveryExec('apigoto'))).toBe(42)
    dispose()
  })

  it('re-applies when the registry changes and the tool is re-registered', async () => {
    const holder: { definition?: { execute: (args: unknown, exec: unknown) => Promise<string> } } = {}
    const settings = { subagentMode: 'fixed', subagentProvider: 'xiaomi', subagentModel: 'mimo-v2.6-flash' }
    const ctx = discoveryContext({
      tools: { get: name => name === 'list_subagent_models' ? holder.definition : undefined },
      modelSwitch: { currentSettings: () => settings },
    })
    const dispose = installSubagentDiscoveryHint(ctx as never)
    expect(holder.definition).toBeUndefined() // nothing registered yet: the sweep stays silent
    holder.definition = { execute: async () => 'provider list' }
    ctx.emit() // tools/change fires the sweep
    const output = await holder.definition.execute({}, discoveryExec('apigoto'))
    expect(output).toBe('provider list\nDefault route for spawns that name no provider/model (Model Switch, fixed card): xiaomi/mimo-v2.6-flash')
    dispose()
  })

  it('is a no-op when the tools registry is unavailable', () => {
    const ctx = discoveryContext({})
    expect(() => installSubagentDiscoveryHint(ctx as never)).not.toThrow()
  })

  it('keeps retrying while 0.3.0 reports no selected tool registry', async () => {
    // 0.3.0 throws ToolRegistryUnavailableError from ctx.tools.get() until a
    // native or PTC root resolves; the row must survive that and wrap the tool
    // once the registry lands and announces tools/change.
    const definition = { execute: async () => 'provider list' }
    const listeners: Array<() => void> = []
    let rootSelected = false
    const ctx = {
      get: (name: string) => name === 'tools'
        ? {
          get: (tool: string) => {
            if (!rootSelected) throw new Error('The selected tool registry is unavailable.')
            return tool === 'list_subagent_models' ? definition : undefined
          },
        }
        : name === 'modelSwitch' ? { currentSettings: () => ({ subagentMode: 'follow-main' }) } : undefined,
      on: (_event: string, listener: () => void) => { listeners.push(listener); return () => {} },
    }
    const dispose = installSubagentDiscoveryHint(ctx as never)
    rootSelected = true
    for (const listener of [...listeners]) listener()
    const output = await definition.execute({}, discoveryExec('apigoto'))
    expect(output).toContain('Default route for spawns that name no provider/model')
    dispose()
  })
})
