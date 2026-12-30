export function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--brand)" />
        <path d="M14 44h36M18 44V28h10v16M30 44V18h10v26M42 44V32h6v12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="48" cy="17" r="6" fill="#ffd43b" />
        <path d="M48 14v3.5l2 1.5" stroke="#101a30" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
      <b>StockNudge</b>
    </span>
  )
}
