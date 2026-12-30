import { useMemo, useState } from 'react'
import { dailySeries } from '../domain/forecast.js'
import type { Analysis } from '../domain/service.js'
import type { Dataset, Status } from '../domain/types.js'
import { STATUS_LABEL, STATUS_ORDER } from '../domain/types.js'
import { Empty, StatusBadge, cover } from './bits.js'
import { Spark } from './charts.js'

type SortKey = 'status' | 'name' | 'cover' | 'sales'

export function Stock({ a, data, onOpen }: { a: Analysis; data: Dataset; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<Status | 'all'>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey>('status')
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = a.plans.filter((p) => (filter === 'all' || p.status === filter) && (needle === '' || p.sku.name.toLowerCase().includes(needle) || p.sku.id.toLowerCase().includes(needle) || p.sku.category.toLowerCase().includes(needle)))
    const key: Record<SortKey, (p: (typeof list)[number]) => number | string> = {
      status: (p) => STATUS_ORDER.indexOf(p.status),
      name: (p) => p.sku.name.toLowerCase(),
      cover: (p) => (Number.isFinite(p.cover) ? p.cover : 9999),
      sales: (p) => -p.forecast.daily * p.sku.price,
    }
    return [...list].sort((x, y) => (key[sort](x) < key[sort](y) ? -1 : key[sort](x) > key[sort](y) ? 1 : 0))
  }, [a, filter, q, sort])
  const series = useMemo(() => new Map(a.plans.map((p) => [p.sku.id, dailySeries(data.sales, p.sku.id, data.today, 28)])), [a, data])
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>All products</h1>
          <p className="muted">Open any row to see the forecast and the reasoning behind its number.</p>
        </div>
      </div>
      <div className="toolbar">
        <label className="sr" htmlFor="stock-search">
          Search products
        </label>
        <input id="stock-search" className="input" placeholder="Search name, SKU or category" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips" role="group" aria-label="Filter by status">
          <button className={`chip${filter === 'all' ? ' on' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            All {a.plans.length}
          </button>
          {STATUS_ORDER.map((s) => (
            <button key={s} className={`chip${filter === s ? ' on' : ''}`} aria-pressed={filter === s} onClick={() => setFilter(s)}>
              {STATUS_LABEL[s]} {a.summary.counts[s] ?? 0}
            </button>
          ))}
        </div>
        <label className="sort">
          Sort by{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="status">Urgency</option>
            <option value="name">Name</option>
            <option value="cover">Days of cover</option>
            <option value="sales">Revenue</option>
          </select>
        </label>
      </div>
      {rows.length === 0 ? (
        <section className="card">
          <Empty title="No products match">Try a different search or filter.</Empty>
        </section>
      ) : (
        <div className="card tablecard">
          <table className="tbl">
            <thead>
              <tr>
                <th>Product</th>
                <th>Status</th>
                <th className="num">On shelf</th>
                <th className="num">Cover</th>
                <th>28 days</th>
                <th className="num">Order</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.sku.id}>
                  <td>
                    <button className="link" onClick={() => onOpen(p.sku.id)}>
                      {p.sku.name}
                    </button>
                    <span className="muted tiny">
                      {' '}
                      {p.sku.category} · {p.abc}
                    </span>
                  </td>
                  <td>
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="num">{p.sku.stock}</td>
                  <td className="num">{cover(p.cover)}</td>
                  <td>
                    <Spark values={series.get(p.sku.id) ?? []} />
                  </td>
                  <td className="num">{p.orderQty > 0 ? <b>{p.orderQty}</b> : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
