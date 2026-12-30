import { mulberry32 } from './rng.js'
import type { Dataset, SaleRow, Sku, Supplier } from './types.js'

export const DEMO_START = '2026-09-02'
export const DEMO_DAYS = 120

export const SUPPLIERS: Supplier[] = [
  { id: 'malabar', name: 'Malabar Wholesale', leadDays: 2, reliability: 0.95, minOrderValue: 5000, contact: 'orders@malabarwholesale.example' },
  { id: 'coastal', name: 'Coastal Dairy & Bakery', leadDays: 1, reliability: 0.9, minOrderValue: 1500, contact: 'desk@coastaldairy.example' },
  { id: 'spice', name: 'Spice Route Traders', leadDays: 4, reliability: 0.8, minOrderValue: 8000, contact: 'sales@spiceroute.example' },
  { id: 'fresh', name: 'FreshLink Produce', leadDays: 1, reliability: 0.85, minOrderValue: 2000, contact: 'hello@freshlink.example' },
]

type Profile = 'flat' | 'weekend' | 'xmas' | 'rising' | 'dead' | 'winter' | 'weekday'

/** id, name, category, units a day, cost, price, pack, supplier, days of cover on the shelf, on order, profile */
type Row = [string, string, string, number, number, number, number, string, number, number, Profile]

const ROWS: Row[] = [
  ['RICE-5', 'Matta rice 5 kg', 'Staples', 9, 285, 340, 4, 'malabar', 14, 0, 'flat'],
  ['RICE-1', 'Basmati rice 1 kg', 'Staples', 11, 118, 149, 10, 'malabar', 3, 0, 'weekend'],
  ['ATTA-5', 'Whole wheat atta 5 kg', 'Staples', 8, 205, 249, 4, 'malabar', 0, 0, 'flat'],
  ['SUGAR-1', 'Sugar 1 kg', 'Staples', 18, 41, 52, 20, 'malabar', 21, 0, 'flat'],
  ['SALT-1', 'Iodised salt 1 kg', 'Staples', 7, 14, 22, 24, 'malabar', 60, 0, 'flat'],
  ['OIL-1', 'Coconut oil 1 L', 'Staples', 13, 188, 235, 12, 'malabar', 5, 0, 'weekend'],
  ['OIL-SUN', 'Sunflower oil 1 L', 'Staples', 10, 128, 158, 12, 'malabar', 11, 12, 'flat'],
  ['DAL-TOOR', 'Toor dal 1 kg', 'Staples', 8, 132, 168, 10, 'malabar', 9, 0, 'flat'],
  ['DAL-MOONG', 'Moong dal 1 kg', 'Staples', 5, 118, 152, 10, 'malabar', 130, 0, 'flat'],
  ['TEA-250', 'Strong tea 250 g', 'Staples', 9, 92, 118, 12, 'malabar', 8, 0, 'winter'],
  ['COFFEE-200', 'Filter coffee 200 g', 'Staples', 6, 138, 175, 12, 'malabar', 17, 0, 'winter'],
  ['NOODLES', 'Instant noodles 5-pack', 'Staples', 12, 62, 80, 24, 'malabar', 26, 0, 'weekend'],
  ['MILK-500', 'Toned milk 500 ml', 'Dairy & bakery', 42, 24, 29, 24, 'coastal', 1, 0, 'weekday'],
  ['CURD-400', 'Curd 400 g', 'Dairy & bakery', 16, 29, 38, 12, 'coastal', 2, 0, 'weekend'],
  ['PANEER-200', 'Paneer 200 g', 'Dairy & bakery', 6, 66, 88, 10, 'coastal', 4, 0, 'weekend'],
  ['EGGS-12', 'Eggs tray of 12', 'Dairy & bakery', 14, 70, 90, 6, 'coastal', 3, 0, 'weekend'],
  ['BREAD-W', 'Sandwich bread', 'Dairy & bakery', 22, 31, 40, 20, 'coastal', 1, 0, 'weekday'],
  ['BUTTER-100', 'Butter 100 g', 'Dairy & bakery', 5, 49, 60, 12, 'coastal', 15, 0, 'flat'],
  ['CAKE-PLUM', 'Plum cake 400 g', 'Dairy & bakery', 6, 128, 180, 6, 'coastal', 10, 0, 'xmas'],
  ['ICE-VAN', 'Vanilla ice cream 500 ml', 'Dairy & bakery', 4, 98, 135, 6, 'coastal', 105, 0, 'winter'],
  ['CHILLI-100', 'Kashmiri chilli powder 100 g', 'Spices', 7, 36, 55, 25, 'spice', 12, 0, 'flat'],
  ['TURMERIC', 'Turmeric powder 100 g', 'Spices', 6, 22, 35, 25, 'spice', 3, 0, 'flat'],
  ['CORIANDER', 'Coriander powder 100 g', 'Spices', 5, 28, 42, 25, 'spice', 22, 0, 'flat'],
  ['PEPPER-50', 'Black pepper 50 g', 'Spices', 4, 64, 95, 20, 'spice', 40, 0, 'xmas'],
  ['CARDAMOM', 'Cardamom 25 g', 'Spices', 3, 118, 170, 10, 'spice', 18, 0, 'xmas'],
  ['GARAM', 'Garam masala 50 g', 'Spices', 5, 40, 62, 25, 'spice', 160, 0, 'flat'],
  ['SAFFRON', 'Saffron 1 g', 'Spices', 1, 210, 320, 5, 'spice', 70, 0, 'dead'],
  ['TOMATO', 'Tomato 1 kg', 'Produce', 24, 28, 40, 10, 'fresh', 2, 0, 'weekend'],
  ['ONION', 'Onion 1 kg', 'Produce', 27, 30, 44, 25, 'fresh', 6, 0, 'flat'],
  ['POTATO', 'Potato 1 kg', 'Produce', 20, 24, 36, 25, 'fresh', 9, 0, 'flat'],
  ['BANANA', 'Banana nendran 1 kg', 'Produce', 17, 42, 62, 10, 'fresh', 1, 0, 'weekend'],
  ['GINGER', 'Ginger 250 g', 'Produce', 8, 18, 30, 10, 'fresh', 4, 0, 'flat'],
  ['OATMILK', 'Oat milk 1 L', 'Produce', 3, 168, 235, 6, 'fresh', 24, 0, 'rising'],
  ['APPLE', 'Apple 1 kg', 'Produce', 9, 150, 210, 6, 'fresh', 5, 0, 'rising'],
  ['CHOC-BAR', 'Dark chocolate bar', 'Snacks', 8, 62, 90, 24, 'malabar', 7, 0, 'xmas'],
  ['BISCUIT-G', 'Glucose biscuits 300 g', 'Snacks', 15, 18, 26, 40, 'malabar', 28, 0, 'flat'],
  ['CHIPS-L', 'Banana chips 200 g', 'Snacks', 10, 52, 78, 20, 'malabar', 6, 0, 'xmas'],
]

function gauss(rnd: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
}

const WEEKEND = [1.5, 0.85, 0.85, 0.9, 0.95, 1.1, 1.35]
const WEEKDAY = [0.7, 1.15, 1.1, 1.05, 1.05, 1.0, 0.95]
function trend(p: Profile, day: number): number {
  const last = DEMO_DAYS - 1
  if (p === 'xmas') return 1 + Math.max(0, (day - (last - 24)) / 24) * 1.3
  if (p === 'rising') return 0.7 + (day / last) * 1.1
  if (p === 'winter') return 1.25 - (day / last) * 0.6
  if (p === 'dead') return day < 58 ? 1 : 0
  return 1
}

export function weekdayShape(p: Profile): number[] {
  return p === 'weekend' ? WEEKEND : p === 'weekday' ? WEEKDAY : p === 'xmas' ? [1.2, 0.9, 0.9, 0.95, 1, 1, 1.1] : [1, 1, 1, 1, 1, 1, 1]
}

/** The Greenleaf Pantry demo: a neighbourhood grocery in Kochi, 120 days of sales. Fully deterministic. */
export function demoDataset(): Dataset {
  const rnd = mulberry32(20260902)
  const sales: SaleRow[] = []
  const skus: Sku[] = []
  const startDow = new Date(DEMO_START + 'T00:00:00Z').getUTCDay()
  for (const [id, name, category, rate, cost, price, pack, supplierId, cover, onOrder, profile] of ROWS) {
    const shape = weekdayShape(profile)
    for (let day = 0; day < DEMO_DAYS; day++) {
      const mu = rate * (shape[(startDow + day) % 7] as number) * trend(profile, day)
      if (mu <= 0) continue
      const qty = Math.max(0, Math.round(mu + gauss(rnd) * Math.sqrt(mu) * 0.9))
      if (qty > 0) sales.push({ day, sku: id, qty })
    }
    const stock = profile === 'dead' ? 11 : Math.round(rate * cover * (profile === 'xmas' && cover > 0 ? 1.4 : 1))
    skus.push({ id, name, category, cost, price, stock, onOrder, packSize: pack, moq: pack, supplierId })
  }
  return { shop: 'Greenleaf Pantry', startDate: DEMO_START, today: DEMO_DAYS - 1, skus, suppliers: SUPPLIERS.map((s) => ({ ...s })), sales }
}

export function salesCsv(d: Dataset): string {
  const date = (n: number) => new Date(Date.parse(d.startDate + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)
  return ['date,sku,qty', ...d.sales.map((s) => `${date(s.day)},${s.sku},${s.qty}`)].join('\n')
}
export function stockCsv(d: Dataset): string {
  const sup = new Map(d.suppliers.map((s) => [s.id, s]))
  return ['sku,name,stock,cost,price,pack,supplier,lead_days,on_order', ...d.skus.map((s) => `${s.id},${s.name},${s.stock},${s.cost},${s.price},${s.packSize},${sup.get(s.supplierId)?.name ?? ''},${sup.get(s.supplierId)?.leadDays ?? 7},${s.onOrder}`)].join('\n')
}
