import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/domain/plan.js'
import { demoDataset } from '../src/domain/seed.js'
import { initialState, reducer, type SentOrder } from '../src/domain/store.js'

const order = (skuId: string, qty: number): SentOrder => ({ supplierId: 's', supplier: 'S', day: 119, lines: [{ skuId, qty }], total: qty * 10 })

describe('store', () => {
  it('starts with the demo shop and default settings', () => {
    const s = initialState()
    expect(s.isDemo).toBe(true)
    expect(s.settings).toEqual(DEFAULT_SETTINGS)
    expect(s.sent).toEqual([])
  })
  it('records and clears quantity overrides, never below zero', () => {
    let s = reducer(initialState(), { type: 'override', sku: 'X', qty: 12.4 })
    expect(s.overrides.X).toBe(12)
    s = reducer(s, { type: 'override', sku: 'X', qty: -5 })
    expect(s.overrides.X).toBe(0)
    s = reducer(s, { type: 'clearOverride', sku: 'X' })
    expect('X' in s.overrides).toBe(false)
  })
  it('clears overrides when the settings change', () => {
    let s = reducer(initialState(), { type: 'override', sku: 'X', qty: 3 })
    s = reducer(s, { type: 'settings', settings: { serviceLevel: 0.9, reviewDays: 5 } })
    expect(s.overrides).toEqual({})
    expect(s.settings.serviceLevel).toBe(0.9)
  })
  it('marks an order sent: stock on order goes up and the override goes away', () => {
    const id = demoDataset().skus[0]!.id
    const before = initialState().data.skus[0]!.onOrder
    let s = reducer(initialState(), { type: 'override', sku: id, qty: 30 })
    s = reducer(s, { type: 'send', order: order(id, 30) })
    expect(s.sent).toHaveLength(1)
    expect(s.data.skus[0]!.onOrder).toBe(before + 30)
    expect(id in s.overrides).toBe(false)
  })
  it('receiving moves it from on order to on hand', () => {
    const id = demoDataset().skus[0]!.id
    const base = initialState().data.skus[0]!
    let s = reducer(initialState(), { type: 'send', order: order(id, 30) })
    s = reducer(s, { type: 'receive', index: 0 })
    expect(s.sent).toHaveLength(0)
    expect(s.data.skus[0]!.onOrder).toBe(base.onOrder)
    expect(s.data.skus[0]!.stock).toBe(base.stock + 30)
  })
  it('ignores a receive for an order that does not exist', () => {
    const s = initialState()
    expect(reducer(s, { type: 'receive', index: 4 })).toBe(s)
  })
  it('loads a new data set and resets to the demo', () => {
    const custom = { ...demoDataset(), shop: 'Mine' }
    let s = reducer(initialState(), { type: 'load', data: custom })
    expect(s.isDemo).toBe(false)
    expect(s.data.shop).toBe('Mine')
    s = reducer(s, { type: 'reset' })
    expect(s.isDemo).toBe(true)
    expect(s.data.shop).toBe('Greenleaf Pantry')
  })
})
