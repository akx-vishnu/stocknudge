import { buildDataset } from './domain/csv.js'
import { brief, type Brief } from './domain/service.js'
import { demoDataset } from './domain/seed.js'
import type { Settings } from './domain/types.js'

export type Source = 'server' | 'browser'

async function call<T>(path: string, body: unknown): Promise<T> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 4000)
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
    if (!res.ok) throw new Error(`${path} returned ${res.status}`)
    if (!(res.headers.get('content-type') ?? '').includes('json')) throw new Error(`${path} did not return JSON`)
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

export type BriefResult = Brief & { warnings: string[] }

/** Tries the serverless API first and runs the same domain code in the browser if it cannot be reached. */
export async function fetchBrief(input: { demo: true } | { sales: string; stock: string }, settings: Settings): Promise<{ result: BriefResult; source: Source }> {
  try {
    return { result: await call<BriefResult>('/api/analyze', { ...input, settings }), source: 'server' }
  } catch {
    if ('demo' in input) return { result: { ...brief(demoDataset(), settings), warnings: [] }, source: 'browser' }
    const { data, errors } = buildDataset(input.sales, input.stock)
    if (!data) throw new Error(errors.slice(0, 3).map((e) => e.message).join(' '))
    return { result: { ...brief(data, settings), warnings: errors.map((e) => e.message) }, source: 'browser' }
  }
}
