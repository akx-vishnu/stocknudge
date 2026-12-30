import { useEffect, useRef } from 'react'
import type { Dataset, Plan } from '../domain/types.js'
import { dayToDate, prettyDate } from '../domain/time.js'
import { money } from '../domain/stats.js'
import { StatusBadge, cover } from './bits.js'
import { SkuChart } from './charts.js'

export function SkuPanel({ plan, data, onClose }: { plan: Plan; data: Dataset; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open && typeof d.showModal === 'function') d.showModal()
    else if (d) d.setAttribute('open', '')
  }, [])
  const f = plan.forecast
  return (
    <dialog ref={ref} className="sku-dialog" aria-labelledby="sku-title" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="dlg-head">
        <div>
          <h2 id="sku-title">{plan.sku.name}</h2>
          <p className="muted">
            {plan.sku.id} · {plan.sku.category} · class {plan.abc} · {plan.supplier.name}
          </p>
        </div>
        <button className="btn ghost small" onClick={onClose} aria-label="Close details">
          Close
        </button>
      </div>
      <div className="dlg-grid">
        <div>
          <StatusBadge status={plan.status} />
          <dl className="facts">
            <div><dt>On the shelf</dt><dd>{plan.sku.stock}</dd></div>
            <div><dt>On order</dt><dd>{plan.sku.onOrder}</dd></div>
            <div><dt>Cover</dt><dd>{cover(plan.cover)}</dd></div>
            <div><dt>Runs out</dt><dd>{plan.stockoutDay === null ? 'not soon' : prettyDate(dayToDate(data.startDate, plan.stockoutDay))}</dd></div>
            <div><dt>Sells a day</dt><dd>{f.daily.toFixed(1)}</dd></div>
            <div><dt>Reorder point</dt><dd>{Math.round(plan.reorderPoint)}</dd></div>
            <div><dt>Safety stock</dt><dd>{Math.round(plan.safety)}</dd></div>
            <div><dt>Order up to</dt><dd>{Math.round(plan.target)}</dd></div>
            <div><dt>Margin at risk</dt><dd>{money(plan.marginAtRisk)}</dd></div>
          </dl>
        </div>
        <SkuChart plan={plan} data={data} />
      </div>
      <h3>Why this number</h3>
      <ol className="why">
        {plan.why.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ol>
    </dialog>
  )
}
