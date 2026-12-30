import { expectedOn } from '../domain/forecast.js'
import type { Plan, Status } from '../domain/types.js'
import { STATUS_LABEL, STATUS_ORDER } from '../domain/types.js'
import { dailySeries } from '../domain/forecast.js'
import { dayToDate, prettyDate } from '../domain/time.js'
import type { Dataset } from '../domain/types.js'

export function Spark({ values, color = 'var(--accent)' }: { values: number[]; color?: string }) {
  const w = 84
  const h = 24
  const max = Math.max(1, ...values)
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ')
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

/** Weekly totals so a noisy daily series reads clearly: 12 weeks of history, 2 weeks forecast, reorder point as a dashed line. */
export function SkuChart({ plan, data }: { plan: Plan; data: Dataset }) {
  const series = dailySeries(data.sales, plan.sku.id, data.today, 84)
  const hist = Array.from({ length: 12 }, (_, w) => series.slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0))
  const fc = [1, 2].map((w) => Array.from({ length: 7 }, (_, d) => expectedOn(plan.forecast, data.startDate, data.today + (w - 1) * 7 + d + 1)).reduce((a, b) => a + b, 0))
  const all = [...hist, ...fc]
  const max = Math.max(1, ...all) * 1.15
  const w = 520
  const h = 170
  const pad = { l: 34, r: 8, t: 8, b: 22 }
  const bw = (w - pad.l - pad.r) / all.length
  const y = (v: number) => pad.t + (h - pad.t - pad.b) * (1 - v / max)
  const label = (i: number) => (i < 12 ? prettyDate(dayToDate(data.startDate, data.today - 83 + i * 7)) : i === 12 ? 'next wk' : '+2 wk')
  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Weekly units sold for ${plan.sku.name} over 12 weeks and the forecast for the next 2 weeks`}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(max * t)} y2={y(max * t)} stroke="var(--line)" />
            <text x={pad.l - 6} y={y(max * t) + 4} textAnchor="end">
              {Math.round(max * t)}
            </text>
          </g>
        ))}
        {all.map((v, i) => (
          <g key={i}>
            <rect x={pad.l + i * bw + bw * 0.14} width={bw * 0.72} y={y(v)} height={Math.max(0, h - pad.b - y(v))} rx="2" fill={i >= 12 ? 'var(--brand)' : 'var(--accent)'} opacity={i >= 12 ? 0.55 : 0.9} />
            {(i % 3 === 0 || i >= 12) && (
              <text x={pad.l + i * bw + bw / 2} y={h - 6} textAnchor="middle">
                {label(i)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="legend">
        <span>
          <i style={{ background: 'var(--accent)' }} />
          Units sold a week
        </span>
        <span>
          <i style={{ background: 'var(--brand)', opacity: 0.55 }} />
          Forecast
        </span>
      </figcaption>
    </figure>
  )
}

export function StatusBar({ counts }: { counts: Record<string, number> }) {
  const total = Math.max(1, STATUS_ORDER.reduce((a, s) => a + (counts[s] ?? 0), 0))
  return (
    <div>
      <div className="statusbar" role="img" aria-label={STATUS_ORDER.map((s) => `${counts[s] ?? 0} ${STATUS_LABEL[s]}`).join(', ')}>
        {STATUS_ORDER.map((s: Status) => (counts[s] ?? 0) > 0 && <span key={s} className={`seg s-${s}`} style={{ width: `${((counts[s] ?? 0) / total) * 100}%` }} />)}
      </div>
      <ul className="statuslegend">
        {STATUS_ORDER.map((s) => (
          <li key={s}>
            <i className={`dot s-${s}`} />
            {STATUS_LABEL[s]} <b>{counts[s] ?? 0}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
