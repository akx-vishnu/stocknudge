import { DEFAULT_SETTINGS } from './plan.js'
import { demoDataset } from './seed.js'
import type { Dataset, Settings } from './types.js'

export interface SentOrder {
  supplierId: string
  supplier: string
  day: number
  lines: { skuId: string; qty: number }[]
  total: number
}

export interface State {
  data: Dataset
  settings: Settings
  /** Quantity changes made by the owner, by SKU. */
  overrides: Record<string, number>
  sent: SentOrder[]
  isDemo: boolean
}

export type Action =
  | { type: 'settings'; settings: Settings }
  | { type: 'override'; sku: string; qty: number }
  | { type: 'clearOverride'; sku: string }
  | { type: 'send'; order: SentOrder }
  | { type: 'receive'; index: number }
  | { type: 'load'; data: Dataset }
  | { type: 'reset' }

export const initialState = (): State => ({ data: demoDataset(), settings: { ...DEFAULT_SETTINGS }, overrides: {}, sent: [], isDemo: true })

export function reducer(state: State, a: Action): State {
  switch (a.type) {
    case 'settings':
      return { ...state, settings: a.settings, overrides: {} }
    case 'override':
      return { ...state, overrides: { ...state.overrides, [a.sku]: Math.max(0, Math.round(a.qty)) } }
    case 'clearOverride': {
      const { [a.sku]: _drop, ...rest } = state.overrides
      void _drop
      return { ...state, overrides: rest }
    }
    case 'send': {
      const add = new Map(a.order.lines.map((l) => [l.skuId, l.qty]))
      const overrides = { ...state.overrides }
      for (const l of a.order.lines) delete overrides[l.skuId]
      return {
        ...state,
        overrides,
        sent: [a.order, ...state.sent],
        data: { ...state.data, skus: state.data.skus.map((s) => (add.has(s.id) ? { ...s, onOrder: s.onOrder + (add.get(s.id) as number) } : s)) },
      }
    }
    case 'receive': {
      const o = state.sent[a.index]
      if (!o) return state
      const got = new Map(o.lines.map((l) => [l.skuId, l.qty]))
      return {
        ...state,
        sent: state.sent.filter((_, i) => i !== a.index),
        data: { ...state.data, skus: state.data.skus.map((s) => (got.has(s.id) ? { ...s, onOrder: Math.max(0, s.onOrder - (got.get(s.id) as number)), stock: s.stock + (got.get(s.id) as number) } : s)) },
      }
    }
    case 'load':
      return { data: a.data, settings: state.settings, overrides: {}, sent: [], isDemo: false }
    case 'reset':
      return initialState()
  }
}
