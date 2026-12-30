import { useState } from 'react'
import type { Analysis } from '../domain/service.js'
import type { Action, State } from '../domain/store.js'
import { poCsv, poText } from '../domain/po.js'
import { money } from '../domain/stats.js'
import { dayToDate, prettyDate } from '../domain/time.js'
import type { PurchaseOrder } from '../domain/types.js'
import { Empty, StatusBadge } from './bits.js'

function download(name: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function OrderCard({ order, state, a, dispatch, onOpen }: { order: PurchaseOrder; state: State; a: Analysis; dispatch: (x: Action) => void; onOpen: (id: string) => void }) {
  const [copied, setCopied] = useState(false)
  const [print, setPrint] = useState(false)
  const plans = new Map(a.plans.map((p) => [p.sku.id, p]))
  const text = poText(order, state.data)
  const set = (id: string, qty: number) => dispatch({ type: 'override', sku: id, qty })
  return (
    <article className={`card po-card${print ? ' print-me' : ''}`} aria-label={`Order for ${order.supplier.name}`}>
      <header className="po-head">
        <div>
          <h2>{order.supplier.name}</h2>
          <p className="muted">
            Lead time {order.supplier.leadDays} day{order.supplier.leadDays === 1 ? '' : 's'} · {Math.round(order.supplier.reliability * 100)}% on time · arrives by {prettyDate(dayToDate(state.data.startDate, order.eta))}
          </p>
        </div>
        <b className="po-total">{money(order.total)}</b>
      </header>
      <table className="tbl">
        <thead>
          <tr>
            <th>Product</th>
            <th>Status</th>
            <th className="num">Cost</th>
            <th className="num">Quantity</th>
            <th className="num">Value</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((l) => {
            const p = plans.get(l.skuId)
            const step = p?.sku.packSize ?? 1
            return (
              <tr key={l.skuId}>
                <td>
                  <button className="link" onClick={() => onOpen(l.skuId)}>
                    {l.name}
                  </button>
                </td>
                <td>
                  <StatusBadge status={l.status} />
                </td>
                <td className="num">₹{l.unitCost}</td>
                <td className="num">
                  <span className="stepper">
                    <button className="btn ghost small" aria-label={`Fewer ${l.name}`} onClick={() => set(l.skuId, Math.max(0, l.qty - step))}>
                      −
                    </button>
                    <input aria-label={`Quantity of ${l.name}`} inputMode="numeric" value={l.qty} onChange={(e) => set(l.skuId, Number(e.target.value.replace(/\D/g, '')))} />
                    <button className="btn ghost small" aria-label={`More ${l.name}`} onClick={() => set(l.skuId, l.qty + step)}>
                      +
                    </button>
                  </span>
                </td>
                <td className="num">{money(l.value)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {order.shortBy > 0 && (
        <div className="note warn" role="status">
          <b>{money(order.shortBy)} short of the {money(order.supplier.minOrderValue)} minimum.</b>{' '}
          {order.topUp.length > 0 ? (
            <>
              Add {order.topUp.map((t) => `${t.qty} ${t.name}`).join(', ')} (all due soon anyway).{' '}
              <button className="btn small" onClick={() => order.topUp.forEach((t) => set(t.skuId, t.qty))}>
                Add them
              </button>
            </>
          ) : (
            'Wait a day or two and combine with the next order.'
          )}
        </div>
      )}
      <div className="po-actions">
        <button
          className="btn ghost small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              setCopied(true)
              setTimeout(() => setCopied(false), 1800)
            } catch {
              setCopied(false)
            }
          }}
        >
          {copied ? 'Copied' : 'Copy message'}
        </button>
        <button className="btn ghost small" onClick={() => download(`order-${order.supplier.id}.csv`, poCsv(order), 'text/csv')}>
          Download CSV
        </button>
        <button
          className="btn ghost small"
          onClick={() => {
            setPrint(true)
            setTimeout(() => {
              window.print()
              setPrint(false)
            }, 50)
          }}
        >
          Print or save PDF
        </button>
        <span className="spacer" />
        <button
          className="btn"
          onClick={() => dispatch({ type: 'send', order: { supplierId: order.supplier.id, supplier: order.supplier.name, day: state.data.today, lines: order.lines.map((l) => ({ skuId: l.skuId, qty: l.qty })), total: order.total } })}
        >
          Mark as sent
        </button>
      </div>
      <details className="msg">
        <summary>Message to the supplier</summary>
        <pre>{text}</pre>
      </details>
      <pre className="print-only">{text}</pre>
    </article>
  )
}

export function Reorder({ state, a, dispatch, onOpen }: { state: State; a: Analysis; dispatch: (x: Action) => void; onOpen: (id: string) => void }) {
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Draft orders</h1>
          <p className="muted">One order per supplier. Change a quantity and everything updates. Nothing is sent to a real supplier.</p>
        </div>
        {Object.keys(state.overrides).length > 0 && (
          <button className="btn ghost small" onClick={() => dispatch({ type: 'settings', settings: state.settings })}>
            Undo my changes
          </button>
        )}
      </div>
      {a.orders.length === 0 ? (
        <section className="card">
          <Empty title="No orders to place">Everything has enough cover. Come back tomorrow, or mark a sent order as received below to see stock change.</Empty>
        </section>
      ) : (
        a.orders.map((o) => <OrderCard key={o.supplier.id} order={o} state={state} a={a} dispatch={dispatch} onOpen={onOpen} />)
      )}
      {state.sent.length > 0 && (
        <section className="card">
          <h2>Sent orders</h2>
          <ul className="rows compact">
            {state.sent.map((o, i) => (
              <li key={`${o.supplierId}-${i}`} className="sent-row">
                <span className="row-main">
                  <b>{o.supplier}</b>
                  <span className="muted">
                    {o.lines.length} line{o.lines.length === 1 ? '' : 's'} · {money(o.total)} · sent {prettyDate(dayToDate(state.data.startDate, o.day))}
                  </span>
                </span>
                <button className="btn ghost small" onClick={() => dispatch({ type: 'receive', index: i })}>
                  Mark received
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
