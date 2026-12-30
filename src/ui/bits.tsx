import type { ReactNode } from 'react'
import { STATUS_LABEL, type Status } from '../domain/types.js'

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge s-${status}`}>{STATUS_LABEL[status]}</span>
}

export function Kpi({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'bad' | 'warn' | 'good' }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <span className="kpi-label">{label}</span>
      <b className="kpi-value">{value}</b>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  )
}

export const cover = (c: number): string => (Number.isFinite(c) ? (c === 0 ? 'under a day' : `${c} day${c === 1 ? '' : 's'}`) : 'no sales')
