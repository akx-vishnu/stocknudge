import { dateToDay } from './time.js'
import type { Dataset, SaleRow, Sku, Supplier } from './types.js'

export interface CsvIssue {
  line: number
  message: string
}
export const MAX_ROWS = 60_000

export function splitCsv(text: string): string[][] {
  const rows: string[][] = []
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (raw.trim() === '') continue
    const cells: string[] = []
    let cur = ''
    let q = false
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i]
      if (q) {
        if (ch === '"' && raw[i + 1] === '"') {
          cur += '"'
          i++
        } else if (ch === '"') q = false
        else cur += ch
      } else if (ch === '"') q = true
      else if (ch === ',' || ch === '\t' || ch === ';') {
        cells.push(cur.trim())
        cur = ''
      } else cur += ch
    }
    cells.push(cur.trim())
    rows.push(cells)
  }
  return rows
}

function headerMap(first: string[], want: string[]): Map<string, number> | null {
  const names = first.map((c) => c.toLowerCase().replace(/[^a-z]/g, ''))
  if (!want.slice(0, 2).every((w) => names.includes(w))) return null
  return new Map(names.map((n, i) => [n, i]))
}

export interface SalesParse {
  rows: { date: string; sku: string; qty: number }[]
  errors: CsvIssue[]
}

/** Parses `date,sku,qty` lines (header optional). Bad lines are reported, not thrown. */
export function parseSales(text: string): SalesParse {
  const rows = splitCsv(text)
  const errors: CsvIssue[] = []
  const out: SalesParse['rows'] = []
  if (rows.length === 0) return { rows: out, errors: [{ line: 0, message: 'The sales file is empty.' }] }
  const head = headerMap(rows[0] as string[], ['date', 'sku', 'qty'])
  const di = head?.get('date') ?? 0
  const si = head?.get('sku') ?? 1
  const qi = head?.get('qty') ?? head?.get('quantity') ?? 2
  const body = head ? rows.slice(1) : rows
  if (body.length > MAX_ROWS) return { rows: out, errors: [{ line: 0, message: `Too many rows (${body.length}). The demo handles up to ${MAX_ROWS}.` }] }
  body.forEach((r, i) => {
    const line = i + (head ? 2 : 1)
    const date = r[di] ?? ''
    const sku = (r[si] ?? '').trim()
    const qty = Number(r[qi])
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push({ line, message: `Date "${date}" is not in YYYY-MM-DD form.` })
    else if (dateToDay(date, date) === null) errors.push({ line, message: `Date "${date}" does not exist.` })
    else if (!sku) errors.push({ line, message: 'SKU is empty.' })
    else if (!Number.isFinite(qty) || r[qi] === '' || r[qi] === undefined) errors.push({ line, message: `Quantity "${r[qi] ?? ''}" is not a number.` })
    else if (qty < 0) errors.push({ line, message: 'Negative quantity (return). Remove it or net it out first.' })
    else if (qty > 0) out.push({ date, sku, qty })
  })
  return { rows: out, errors }
}

export interface StockParse {
  items: { sku: string; name: string; stock: number; cost: number; price: number; pack: number; supplier: string; leadDays: number; onOrder: number }[]
  errors: CsvIssue[]
}

/** Parses `sku,stock` plus optional name, cost, price, pack, supplier, lead_days, on_order columns. */
export function parseStock(text: string): StockParse {
  const rows = splitCsv(text)
  const errors: CsvIssue[] = []
  const items: StockParse['items'] = []
  if (rows.length === 0) return { items, errors }
  const head = headerMap(rows[0] as string[], ['sku', 'stock'])
  if (!head) return { items, errors: [{ line: 1, message: 'Stock file needs a header with at least sku and stock.' }] }
  const get = (r: string[], k: string, alt?: string) => r[head.get(k) ?? (alt ? (head.get(alt) ?? -1) : -1)] ?? ''
  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const sku = get(r, 'sku').trim()
    const stock = Number(get(r, 'stock'))
    if (!sku) return void errors.push({ line, message: 'SKU is empty.' })
    if (!Number.isFinite(stock) || stock < 0 || get(r, 'stock') === '') return void errors.push({ line, message: `Stock "${get(r, 'stock')}" must be zero or more.` })
    const num = (k: string, d: number, alt?: string) => {
      const v = get(r, k, alt)
      const n = Number(v)
      return v !== '' && Number.isFinite(n) && n >= 0 ? n : d
    }
    items.push({
      sku,
      name: get(r, 'name') || sku,
      stock,
      cost: num('cost', 0),
      price: num('price', 0),
      pack: Math.max(1, Math.round(num('pack', 1, 'packsize'))),
      supplier: get(r, 'supplier') || 'Default supplier',
      leadDays: Math.max(1, Math.round(num('leaddays', 7))),
      onOrder: num('onorder', 0),
    })
  })
  return { items, errors }
}

/** Joins the two files into a data set. Day 0 is the earliest sale date. */
export function buildDataset(salesText: string, stockText: string, shop = 'Your shop'): { data: Dataset | null; errors: CsvIssue[] } {
  const sales = parseSales(salesText)
  const stock = parseStock(stockText)
  const errors = [...sales.errors.map((e) => ({ ...e, message: `Sales line ${e.line}: ${e.message}` })), ...stock.errors.map((e) => ({ ...e, message: `Stock line ${e.line}: ${e.message}` }))]
  if (sales.rows.length === 0) return { data: null, errors: errors.length ? errors : [{ line: 0, message: 'No usable sales rows.' }] }
  if (stock.items.length === 0) return { data: null, errors: [...errors, { line: 0, message: 'Add a stock file so we know what is on the shelf.' }] }
  const dates = sales.rows.map((r) => r.date).sort()
  const startDate = dates[0] as string
  const endDate = dates[dates.length - 1] as string
  const today = dateToDay(startDate, endDate) as number
  if (today < 13) return { data: null, errors: [...errors, { line: 0, message: 'Need at least 14 days of sales to forecast.' }] }
  const known = new Set(stock.items.map((i) => i.sku))
  const unknown = new Set(sales.rows.filter((r) => !known.has(r.sku)).map((r) => r.sku))
  const suppliers = new Map<string, Supplier>()
  const skus: Sku[] = stock.items.map((i) => {
    const id = i.supplier.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    if (!suppliers.has(id)) suppliers.set(id, { id, name: i.supplier, leadDays: i.leadDays, reliability: 0.9, minOrderValue: 0, contact: '' })
    return { id: i.sku, name: i.name, category: 'Imported', cost: i.cost, price: i.price || i.cost * 1.3, stock: i.stock, onOrder: i.onOrder, packSize: i.pack, moq: i.pack, supplierId: id }
  })
  if (unknown.size > 0) errors.push({ line: 0, message: `${unknown.size} SKU${unknown.size > 1 ? 's' : ''} in the sales file have no stock row and were skipped (${[...unknown].slice(0, 3).join(', ')}${unknown.size > 3 ? ', ...' : ''}).` })
  const rows: SaleRow[] = sales.rows.filter((r) => known.has(r.sku)).map((r) => ({ day: dateToDay(startDate, r.date) as number, sku: r.sku, qty: r.qty }))
  return { data: { shop, startDate, today, skus, suppliers: [...suppliers.values()], sales: rows }, errors }
}
