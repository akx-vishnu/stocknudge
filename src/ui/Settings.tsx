import type { Action, State } from '../domain/store.js'
import { effectiveLead } from '../domain/plan.js'

export function Settings({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const s = state.settings
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">Two dials change every number in the app.</p>
        </div>
      </div>
      <section className="card form">
        <label>
          <span>
            Service level: <b>{Math.round(s.serviceLevel * 100)}%</b>
          </span>
          <input type="range" min={80} max={99} value={Math.round(s.serviceLevel * 100)} onChange={(e) => dispatch({ type: 'settings', settings: { ...s, serviceLevel: Number(e.target.value) / 100 } })} aria-label="Service level" />
          <small>How often you want a product to be on the shelf when a customer asks. Higher means more safety stock and more cash on the shelf.</small>
        </label>
        <label>
          <span>
            You order every <b>{s.reviewDays}</b> day{s.reviewDays === 1 ? '' : 's'}
          </span>
          <input type="range" min={1} max={21} value={s.reviewDays} onChange={(e) => dispatch({ type: 'settings', settings: { ...s, reviewDays: Number(e.target.value) } })} aria-label="Days between orders" />
          <small>Orders have to cover the days until your next order as well as the delivery time.</small>
        </label>
      </section>
      <section className="card">
        <h2>Suppliers</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Supplier</th>
              <th className="num">Lead time</th>
              <th className="num">On time</th>
              <th className="num">Plan for</th>
              <th className="num">Minimum order</th>
            </tr>
          </thead>
          <tbody>
            {state.data.suppliers.map((x) => (
              <tr key={x.id}>
                <td>{x.name}</td>
                <td className="num">{x.leadDays} d</td>
                <td className="num">{Math.round(x.reliability * 100)}%</td>
                <td className="num">{effectiveLead(x)} d</td>
                <td className="num">₹{x.minOrderValue.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small-note">Unreliable suppliers get a longer planning lead time, so their items reorder earlier.</p>
      </section>
      <section className="card">
        <h2>Method</h2>
        <p className="muted">
          Demand = exponentially weighted level × weekday pattern. Safety stock = z × σ × √(lead + review days). Reorder point = lead-time demand + safety stock. Order up to lead + review days of demand + safety stock, rounded up to full packs and supplier minimums. Everything runs in your browser; the same code backs the serverless API.
        </p>
        <button className="btn ghost small" onClick={() => dispatch({ type: 'reset' })}>
          Reset the demo
        </button>
      </section>
    </div>
  )
}
