import { describe, expect, it, vi } from 'vitest'
import {
  AUXILIARY_DELEGATION_ATTEMPTS,
  AUXILIARY_DELEGATION_PATH,
  decodeAuxiliaryDelegation,
  probeAuxiliaryDelegation,
  readAuxiliaryDelegationOnce,
} from '../src/client/auxiliary-delegation.js'

/** One fetch answer, shaped like the Host's RPC envelope. */
function answer(body: unknown, ok = true) {
  return { ok, json: async () => body } as unknown as Response
}

/** A fetch that records every call and answers from a queue. */
function fakeFetch(answers: Array<Response | Error | string>) {
  const calls: string[] = []
  const bodies: string[] = []
  const impl = vi.fn(async (url: string, init?: { body?: unknown }) => {
    calls.push(url)
    bodies.push(typeof init?.body === 'string' ? init.body : '')
    const next = answers.shift()
    if (next === undefined) throw new Error('no answer left')
    if (next instanceof Error) throw next
    return next as Response
  })
  return { impl: impl as unknown as typeof fetch, calls, bodies }
}

describe('decodeAuxiliaryDelegation', () => {
  it('reads the official plane out of the capabilities answer', () => {
    expect(decodeAuxiliaryDelegation({ capabilities: { auxiliaryDelegation: { state: 'official', tasks: ['auto-review'] } } }))
      .toEqual({ state: 'official' })
  })

  it('carries the host pressure generation without conflating it with delegation', () => {
    expect(decodeAuxiliaryDelegation({ capabilities: { auxiliaryDelegation: { state: 'official' }, compactionWholeWindow: true } })).toEqual({ state: 'official', compactionWholeWindow: true })
    expect(decodeAuxiliaryDelegation({ capabilities: { auxiliaryDelegation: { state: 'plugin' }, compactionWholeWindow: false } })).toEqual({ state: 'plugin', compactionWholeWindow: false })
  })
  it('still reads the older status.auxiliaryModel answer', () => {
    expect(decodeAuxiliaryDelegation({ status: { auxiliaryModel: { state: 'official' } } })).toEqual({ state: 'official' })
  })

  it('reads the plugin plane', () => {
    expect(decodeAuxiliaryDelegation({ status: { auxiliaryModel: { state: 'plugin' } } })).toEqual({ state: 'plugin' })
  })

  it('carries the migration flag even without a state', () => {
    expect(decodeAuxiliaryDelegation({ status: { auxiliaryModel: { migrationFailed: true } } }))
      .toEqual({ migrationFailed: true })
  })

  it('answers nothing for an unknown state, an absent plane or a non-object', () => {
    expect(decodeAuxiliaryDelegation({ status: { auxiliaryModel: { state: 'other' } } })).toBeUndefined()
    expect(decodeAuxiliaryDelegation({ status: {} })).toBeUndefined()
    expect(decodeAuxiliaryDelegation({ status: null })).toBeUndefined()
    expect(decodeAuxiliaryDelegation('nope')).toBeUndefined()
    expect(decodeAuxiliaryDelegation(undefined)).toBeUndefined()
  })
})

describe('readAuxiliaryDelegationOnce', () => {
  it('posts to the plugin capabilities endpoint and decodes the value', async () => {
    const fetchImpl = fakeFetch([answer({ ok: true, value: { capabilities: { auxiliaryDelegation: { state: 'official' } } } })])
    const read = await readAuxiliaryDelegationOnce({ fetch: fetchImpl.impl })
    expect(read).toEqual({ reachable: true, status: { state: 'official' } })
    expect(fetchImpl.calls).toEqual([AUXILIARY_DELEGATION_PATH])
    expect(fetchImpl.bodies[0]).toContain('"endpoint":"capabilities"')
  })

  it('reports an answered Host that carries no status as reachable but empty', async () => {
    const fetchImpl = fakeFetch([answer({ ok: true, value: {} })])
    expect(await readAuxiliaryDelegationOnce({ fetch: fetchImpl.impl })).toEqual({ reachable: true })
  })

  it('reports a refused status as reachable and an absent one as unreachable', async () => {
    const refused = fakeFetch([answer({ ok: false }, false)])
    expect(await readAuxiliaryDelegationOnce({ fetch: refused.impl })).toEqual({ reachable: true })
    const gone = fakeFetch([new Error('ECONNREFUSED')])
    expect(await readAuxiliaryDelegationOnce({ fetch: gone.impl })).toEqual({ reachable: false })
  })
})

describe('probeAuxiliaryDelegation', () => {
  it('retries a Host that answers but carries nothing, then returns the status', async () => {
    const fetchImpl = fakeFetch([
      answer({ ok: true, value: {} }),
      answer({ ok: true, value: { status: { auxiliaryModel: { state: 'plugin' } } } }),
    ])
    const status = await probeAuxiliaryDelegation({ fetch: fetchImpl.impl, wait: async () => undefined })
    expect(status).toEqual({ state: 'plugin' })
    expect(fetchImpl.calls).toHaveLength(2)
  })

  it('stops at the first attempt when nothing is listening', async () => {
    const fetchImpl = fakeFetch([new Error('ECONNREFUSED')])
    const status = await probeAuxiliaryDelegation({ fetch: fetchImpl.impl, wait: async () => undefined })
    expect(status).toBeUndefined()
    expect(fetchImpl.calls).toHaveLength(1)
  })

  it('spends at most the configured attempts on a Host that keeps answering empty', async () => {
    const fetchImpl = fakeFetch(Array.from({ length: AUXILIARY_DELEGATION_ATTEMPTS }, () => answer({ ok: true, value: {} })))
    const status = await probeAuxiliaryDelegation({ fetch: fetchImpl.impl, wait: async () => undefined })
    expect(status).toBeUndefined()
    expect(fetchImpl.calls).toHaveLength(AUXILIARY_DELEGATION_ATTEMPTS)
  })

  it('does not start once the caller aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const fetchImpl = fakeFetch([answer({ ok: true, value: {} })])
    expect(await probeAuxiliaryDelegation({ fetch: fetchImpl.impl, signal: controller.signal })).toBeUndefined()
    expect(fetchImpl.calls).toHaveLength(0)
  })
})