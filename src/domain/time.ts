const DAY = 86_400_000

/** Day number to ISO date (UTC), given the ISO date of day 0. */
export function dayToDate(start: string, day: number): string {
  return new Date(Date.parse(start + 'T00:00:00Z') + day * DAY).toISOString().slice(0, 10)
}
/** ISO date to day number, or null if the text is not a real date. */
export function dateToDay(start: string, iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const t = Date.parse(iso + 'T00:00:00Z')
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso) return null
  return Math.round((t - Date.parse(start + 'T00:00:00Z')) / DAY)
}
/** 0 = Sunday. */
export function weekdayOf(start: string, day: number): number {
  return new Date(Date.parse(start + 'T00:00:00Z') + day * DAY).getUTCDay()
}
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export function prettyDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z')
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}
