import { expect, it, vi } from 'vitest'
import { ModelSwitchAdapterRegistry } from '../src/adapter-registry.js'
import { capabilitiesRpc, installCapabilitiesRpc } from '../src/capabilities-rpc.js'
import { RUNTIME_CAPABILITIES } from '../src/runtime-capabilities.js'

it('delivers registration changes through the Host RPC and closes subscriptions on abort', async () => {
  const registry = new ModelSwitchAdapterRegistry()
  const lifetime = new AbortController()
  const request = new AbortController()
  const rpc = capabilitiesRpc(registry, () => RUNTIME_CAPABILITIES, lifetime.signal)
  expect(await rpc('capabilities', {}, request.signal)).toMatchObject({ ok: true, value: { revision: 0 } })
  const pending = rpc('capabilities', { revision: 0 }, request.signal)
  const dispose = registry.register({ provider: 'late' })
  expect(await pending).toMatchObject({ ok: true, value: { revision: 1 } })
  const removed = rpc('capabilities', { revision: 1 }, request.signal)
  dispose()
  expect(await removed).toMatchObject({ ok: true, value: { revision: 2 } })
  const cancelled = rpc('capabilities', { revision: 2 }, request.signal)
  request.abort()
  expect(await cancelled).toMatchObject({ ok: false, error: { code: 'cancelled' } })
  const stopped = rpc('capabilities', { revision: 2 }, new AbortController().signal)
  lifetime.abort()
  expect(await stopped).toMatchObject({ ok: false, error: { code: 'cancelled' } })
  expect(await rpc('capabilities', { revision: -1 }, request.signal)).toMatchObject({ ok: false, error: { code: 'invalid-request' } })
  expect(await rpc('search', {}, request.signal)).toMatchObject({ ok: false, error: { code: 'unknown-endpoint' } })
})

it('routes group reads, applies and releases to their handlers', async () => {
  const registry = new ModelSwitchAdapterRegistry()
  const lifetime = new AbortController()
  const signal = new AbortController().signal
  const groups = vi.fn(async () => ({ provider: 'apigoto', activeId: '', groups: [] }))
  const switchGroup = vi.fn(async () => ({ status: 'applied' as const }))
  const releaseGroup = vi.fn(async () => ({ status: 'released' as const }))
  const rpc = capabilitiesRpc(registry, () => RUNTIME_CAPABILITIES, lifetime.signal, undefined, undefined, groups, switchGroup, releaseGroup)
  expect(await rpc('groups', { sessionId: 's1' }, signal)).toMatchObject({ ok: true, value: { activeId: '' } })
  expect(await rpc('switch-group', { sessionId: 's1', groupId: 'deep' }, signal)).toMatchObject({ ok: true, value: { status: 'applied' } })
  expect(await rpc('release-group', { sessionId: 's1' }, signal)).toMatchObject({ ok: true, value: { status: 'released' } })
  expect(groups).toHaveBeenCalledWith({ sessionId: 's1' })
  expect(switchGroup).toHaveBeenCalledWith({ sessionId: 's1', groupId: 'deep' })
  expect(releaseGroup).toHaveBeenCalledWith({ sessionId: 's1' })
  const bare = capabilitiesRpc(registry, () => RUNTIME_CAPABILITIES, lifetime.signal)
  expect(await bare('release-group', { sessionId: 's1' }, signal)).toMatchObject({ ok: false, error: { code: 'unsupported' } })
})

it('advances the wire revision when the registry changes', async () => {
  vi.useFakeTimers()
  const registry = new ModelSwitchAdapterRegistry()
  const lifetime = new AbortController()
  const rpc = capabilitiesRpc(registry, () => RUNTIME_CAPABILITIES, lifetime.signal)
  try {
    const first = await rpc('capabilities', {}, lifetime.signal)
    if (!first.ok) throw new Error(first.error.code)
    const revision = (first.value as { revision: number }).revision
    const next = rpc('capabilities', { revision }, lifetime.signal)
    registry.register({ provider: 'dynamic' })
    await vi.advanceTimersByTimeAsync(20_000)
    const result = await next
    expect(result).toMatchObject({ ok: true, value: { revision: revision + 1 } })
  } finally {
    lifetime.abort()
    vi.useRealTimers()
  }
})

it('serves the route on every connection shape this plugin supports', async () => {
  // 0.2/0.3 expose the owner Peer as `browserPeer`; the 0.1.7 line called it
  // `operator`. A Host with neither must still get the route registered.
  for (const shape of [{ browserPeer: { id: 'browser' } }, { operator: { id: 'operator' } }, {}]) {
    const registry = new ModelSwitchAdapterRegistry()
    let route: { fetch: (request: Request) => Promise<Response> } | undefined
    const scope = {
      connection: {
        ...shape,
        fetch: {
          register: (registered: { fetch: (request: Request) => Promise<Response> }) => {
            route = registered
            return async () => undefined
          },
        },
      },
      effect: (body: () => unknown) => {
        body()
        return () => undefined
      },
      get: () => undefined,
    }
    const ctx = {
      inject: (_names: string[], body: (value: unknown) => unknown) => {
        body(scope)
      },
    }
    installCapabilitiesRpc(ctx as never, registry, () => RUNTIME_CAPABILITIES, {} as never)
    expect(route).toBeDefined()
    const response = await route!.fetch(new Request('http://127.0.0.1/api/plugin-rpc/model-switch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: 'rpc-1', method: 'plugin-rpc/model-switch', payload: { endpoint: 'capabilities', payload: {} } }),
    }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ result: { ok: true, value: { revision: 0 } } })
  }
})
