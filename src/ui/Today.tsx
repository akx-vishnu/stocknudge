import { useMemo } from 'react'
import { brief } from '../domain/service.js'
import type { Analysis } from '../domain/service.js'
import type { State } from '../domain/store.js'
import { money } from '../domain/stats.js'
import { dayToDate, prettyDate } from '../domain/time.js'
import { Empty, Kpi, StatusBadge, cover } from './bits.js'
import { StatusBar } from './charts.js'

const RANK = { stockout: 0, critical: 1, reorder: 2, ok: 3, overstock: 4, dead: 5 } as const

export function Today({ state, a, onOpen, go }: { state: State; a: Analysis; onOpen: (id: string) => void; go: (v: 'reorder' | 'stock') => void }) {
  const s = a.summary
  const urgent = useMemo(() => a.plans.filter((p) => p.orderQty > 0).sort((x, y) => RANK[x.status] - RANK[y.status] || y.forecast.daily * y.sku.price - x.forecast.daily * x.sku.price).slice(0, 7), [a])
  const slow = useMemo(() => a.plans.filter((p) => p.status === 'dead' || p.status === 'overstock').sort((x, y) => y.excessCash + y.sku.stock * y.sku.cost - (x.excessCash + x.sku.stock * x.sku.cost)).slice(0, 4), [a])
  const b = brief(state.data, state.settings)
  const date = prettyDate(dayToDate(state.data.startDate, state.data.today))
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Today at {state.data.shop}</h1>
          <p className="muted">
            {date} · {s.skus} products · {state.isDemo ? 'sample shop with 120 days of sales' : 'your uploaded data'}
          </p>
        </div>
        <button className="btn" onClick={() => go('reorder')} disabled={s.ordersToday === 0}>
          Review {a.orders.length} draft order{a.orders.length === 1 ? '' : 's'}
        </button>
      </div>

      <div className="kpis">
        <Kpi label="Need ordering" value={s.ordersToday} hint={`${money(s.orderValue)} across ${a.orders.length} suppliers`} tone={s.ordersToday > 0 ? 'warn' : 'good'} />
        <Kpi label="Out or about to be" value={s.counts.stockout! + s.counts.critical!} hint="empty before the next delivery" tone={s.counts.stockout! + s.counts.critical! > 0 ? 'bad' : 'good'} />
        <Kpi label="Margin at risk" value={money(s.marginAtRisk)} hint="lost while shelves wait for stock" tone={s.marginAtRisk > 0 ? 'bad' : 'good'} />
        <Kpi label="Cash in slow stock" value={money(s.excessCash + s.deadCash)} hint={`${(s.counts.overstock ?? 0) + (s.counts.dead ?? 0)} overstocked or not selling`} tone="warn" />
      </div>

      <div className="grid2">
        <section className="card">
          <h2>Do these first</h2>
          {urgent.length === 0 ? (
            <Empty title="Nothing to order today">Every product has enough cover for its next delivery.</Empty>
          ) : (
            <ul className="rows">
              {urgent.map((p) => (
                <li key={p.sku.id}>
                  <button className="row-btn" onClick={() => onOpen(p.sku.id)} aria-label={`Open ${p.sku.name}`}>
                    <span className="row-main">
                      <b>{p.sku.name}</b>
                      <span className="muted">
                        {p.status === 'stockout' ? 'Empty now' : `Lasts ${cover(p.cover)}`} · delivery takes {p.supplier.leadDays} day{p.supplier.leadDays === 1 ? '' : 's'}
                      </span>
                    </span>
                    <StatusBadge status={p.status} />
                    <span className="row-qty">
                      order <b>{p.orderQty}</b>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2>Shelf health</h2>
          <StatusBar counts={s.counts} />
          <p className="muted small-note">Sales through the last 90 days are weighted by revenue: {Math.round(s.availability * 100)}% of what you sell is safely stocked.</p>
          <h2 style={{ marginTop: 18 }}>Money you can free up</h2>
          {slow.length === 0 ? (
            <p className="muted">No slow stock.</p>
          ) : (
            <ul className="rows compact">
              {slow.map((p) => (
                <li key={p.sku.id}>
                  <button className="row-btn" onClick={() => onOpen(p.sku.id)} aria-label={`Open ${p.sku.name}`}>
                    <span className="row-main">
                      <b>{p.sku.name}</b>
                      <span className="muted">{p.status === 'dead' ? 'No sales for 45+ days' : `${cover(p.cover)} of stock`}</span>
                    </span>
                    <span className="row-qty">
                      <b>{money(p.status === 'dead' ? p.sku.stock * p.sku.cost : p.excessCash)}</b> tied up
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid2">
        <section className="card">
          <h2>What this is worth (estimate)</h2>
          <dl className="facts wide">
            <div><dt>Sales kept each month</dt><dd>{money(a.roi.marginSaved * 4)}</dd></div>
            <div><dt>Cash freed from slow stock</dt><dd>{money(a.roi.cashFreed)}</dd></div>
            <div><dt>Hours saved a month</dt><dd>{a.roi.hoursSaved}</dd></div>
            <div><dt>Monthly value</dt><dd><b>{money(a.roi.monthlyValue)}</b></dd></div>
          </dl>
          <p className="muted small-note">Illustrative: assumes you follow the plan, 40% of missed sales are lost for good, 35% of slow stock is cleared, and your time is worth ₹400 an hour.</p>
        </section>
        <section className="card">
          <h2>Morning brief</h2>
          <pre className="brief">{`${b.shop}: ${b.ordersToday} items to order, ${money(b.orderValue)} in ${b.orders.length} orders.\n${b.urgent.slice(0, 4).map((u) => `• ${u.name}: ${u.status === 'stockout' ? 'empty' : u.cover === null ? 'no sales' : `${u.cover}d left`}, order ${u.orderQty}`).join('\n')}`}</pre>
          <p className="muted small-note">The same text comes from the /api/analyze endpoint, ready to drop into a WhatsApp message.</p>
          <button className="btn ghost small" onClick={() => go('stock')}>
            Browse all products
          </button>
        </section>
      </div>
    </div>
  )
}
