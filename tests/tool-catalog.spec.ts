import { describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import { readToolCatalog, readToolCatalogResult } from '../src/tool-catalog.js'

function ctxWith(tools: unknown, agents?: unknown): Context {
  return {
    get: (name: string) => (name === 'tools' ? tools : name === 'agents' ? agents : undefined),
  } as unknown as Context
}

describe('readToolCatalogResult', () => {
  it('reports a full catalog from public getAll without calling removed schemas()', () => {
    let schemaCalls = 0
    const tools = {
      getAll: () => [
        { name: 'read', description: 'Read a file\nsecond line' },
        { name: 'write', description: 'Write a file' },
      ],
      schemas: () => { schemaCalls += 1; return [] },
    }
    const result = readToolCatalogResult(ctxWith(tools))
    expect(result.view).toBe('full')
    expect(result.tools.map(t => t.name)).toEqual(['read', 'write'])
    expect(result.tools[0]?.description).toBe('Read a file')
    expect(schemaCalls).toBe(0)
    expect(readToolCatalog(ctxWith(tools)).map(t => t.name)).toEqual(['read', 'write'])
  })

  it('skips scopes whose root throws instead of failing the whole read', () => {
    const tools = {
      getAll: (scope?: object) => {
        if (scope === undefined) throw new Error('ToolRegistryUnavailableError')
        return [{ name: 'grep', description: 'Search text' }]
      },
    }
    const agents = { list: () => [{ agent: { scope: true } }] }
    const result = readToolCatalogResult(ctxWith(tools, agents))
    expect(result.view).toBe('full')
    expect(result.tools.map(t => t.name)).toEqual(['grep'])
  })

  it('classifies a run_code-only root as program-only, resolves known inner tools, and never touches the saved list', () => {
    const saved = ['grep', 'my_custom_read', 'custom-*']
    const before = [...saved]
    const known = new Map<string, unknown>([
      ['read', { name: 'read', description: 'Read a file' }],
      ['grep', { name: 'grep', description: 'Search text' }],
      ['my_custom_read', { name: 'my_custom_read', description: 'Custom inner read' }],
    ])
    const tools = {
      getAll: () => [{ name: 'run_code', description: 'Run code' }],
      getRegistration: (name: string) => known.get(name),
    }
    const result = readToolCatalogResult(ctxWith(tools), saved)
    expect(result.view).toBe('program-only')
    const names = result.tools.map(t => t.name)
    expect(names).toContain('run_code')
    expect(names).toContain('read')
    expect(names).toContain('grep')
    expect(names).toContain('my_custom_read')
    expect(names).not.toContain('custom-*')
    expect(saved).toEqual(before)
  })

  it('works on a host without getRegistration (rc.5 style) and keeps view program-only', () => {
    const tools = { getAll: () => [{ name: 'run_code' }] }
    const result = readToolCatalogResult(ctxWith(tools))
    expect(result.view).toBe('program-only')
    expect(result.tools.map(t => t.name)).toEqual(['run_code'])
  })

  it('classifies PTC as program-only even when unscoped getAll lists a few team tools', () => {
    const agentScope = { id: 'ptc-agent' }
    const tools = {
      getAll: (scope?: object) => scope === undefined
        ? [{ name: 'team_task_list' }, { name: 'team_task_get' }]
        : [{ name: 'run_code', description: 'Run code' }],
      getRegistration: (name: string) => (name === 'grep' ? { name: 'grep', description: 'Search' } : undefined),
    }
    const result = readToolCatalogResult(ctxWith(tools, { list: () => [{ agent: agentScope }] }), ['grep'])
    expect(result.view).toBe('program-only')
    expect(result.tools.map(t => t.name)).toContain('grep')
  })

  it('reports unavailable when the tools service is missing or every query throws', () => {
    expect(readToolCatalogResult(ctxWith(undefined))).toEqual({ tools: [], view: 'unavailable' })
    const throwing = { getAll: () => { throw new Error('root gone') }, schemas: () => { throw new Error('gone') } }
    expect(readToolCatalogResult(ctxWith(throwing))).toEqual({ tools: [], view: 'unavailable' })
  })

  it('falls back to legacy schemas() only when getAll is absent', () => {
    const tools = { schemas: () => [{ name: 'read', description: 'legacy read' }] }
    const result = readToolCatalogResult(ctxWith(tools))
    expect(result.view).toBe('full')
    expect(result.tools.map(t => t.name)).toEqual(['read'])
  })
})
