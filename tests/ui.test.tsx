// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { demoDataset, salesCsv, stockCsv } from '../src/domain/seed.js'
import { App } from '../src/ui/App.js'

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const openApp = () => {
  render(<App />)
  fireEvent.click(screen.getAllByRole('button', { name: /open the live demo|try it on a sample/i })[0]!)
}
const tab = (name: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))

describe('landing', () => {
  it('sells the product and carries every credit link', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Never run out of what sells/)
    const credit = screen.getByRole('link', { name: 'Akshaj V Nair' })
    expect(credit.getAttribute('href')).toBe('https://akshajvnair.vercel.app')
    expect(credit.getAttribute('target')).toBe('_blank')
    const gh = screen.getByRole('link', { name: /akx-vishnu/ })
    expect(gh.getAttribute('href')).toBe('https://github.com/akx-vishnu')
    expect(gh.getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('link', { name: 'Hire me' }).getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('link', { name: 'Get in touch' }).getAttribute('href')).toBe('https://akshajvnair.vercel.app')
  })
  it('shows how it works and pricing sections', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /three steps/i })).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Pricing/ })).toBeTruthy()
  })
  it('opens the app and keeps the footer', () => {
    openApp()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Today at Greenleaf Pantry/)
    expect(screen.getByRole('link', { name: 'Hire me' })).toBeTruthy()
  })
  it('opens straight to a view from the url hash', () => {
    location.hash = '#/stock'
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('All products')
  })
  it('goes home from the logo', () => {
    openApp()
    fireEvent.click(screen.getByRole('button', { name: 'StockNudge home' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Never run out/)
  })
})

describe('theme', () => {
  it('toggles dark mode and remembers it', () => {
    render(<App />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Dark mode' })[0]!)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('stocknudge-theme')).toBe('dark')
    fireEvent.click(screen.getAllByRole('button', { name: 'Light mode' })[0]!)
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})

describe('today', () => {
  it('shows the headline numbers and the urgent list', () => {
    openApp()
    expect(screen.getByText('Need ordering')).toBeTruthy()
    expect(screen.getByText('Margin at risk')).toBeTruthy()
    const first = within(screen.getByRole('heading', { name: 'Do these first' }).closest('section')!).getAllByRole('button')[0]!
    expect(first.textContent).toMatch(/Out of stock|Will run out first|Reorder now/)
  })
  it('opens the reasoning for a product and closes it', async () => {
    openApp()
    const row = within(screen.getByRole('heading', { name: 'Do these first' }).closest('section')!).getAllByRole('button')[0]!
    fireEvent.click(row)
    const dlg = await screen.findByRole('dialog', { hidden: true })
    expect(dlg.textContent).toMatch(/Reorder point/)
    expect(dlg.textContent).toMatch(/service level/)
    fireEvent.click(screen.getByRole('button', { name: 'Close details', hidden: true }))
    await waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).toBeNull())
  })
  it('jumps to the draft orders', () => {
    openApp()
    fireEvent.click(screen.getByRole('button', { name: /Review \d+ draft orders?/ }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Draft orders')
  })
})

describe('orders', () => {
  const orders = () => screen.getAllByRole('article')
  it('shows one card per supplier with a total', () => {
    openApp()
    tab('Orders')
    expect(orders().length).toBeGreaterThanOrEqual(3)
    for (const o of orders()) expect(o.textContent).toMatch(/₹/)
  })
  it('recalculates the total when a quantity changes', () => {
    openApp()
    tab('Orders')
    const card = orders()[0]!
    const total = card.querySelector('.po-total')!.textContent
    fireEvent.click(within(card).getAllByRole('button', { name: /^More / })[0]!)
    expect(orders()[0]!.querySelector('.po-total')!.textContent).not.toBe(total)
  })
  it('lets the owner type a quantity and undo it', () => {
    openApp()
    tab('Orders')
    const first = within(orders()[0]!).getAllByRole('textbox')[0] as HTMLInputElement
    const label = first.getAttribute('aria-label')!
    const original = first.value
    fireEvent.change(first, { target: { value: '7' } })
    expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe('7')
    fireEvent.click(screen.getByRole('button', { name: 'Undo my changes' }))
    expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe(original)
  })
  it('warns about a supplier minimum', () => {
    openApp()
    tab('Orders')
    expect(screen.getAllByRole('status').some((n) => /short of the/.test(n.textContent ?? ''))).toBe(true)
  })
  it('marks an order sent, then received', () => {
    openApp()
    tab('Orders')
    const before = orders().length
    const name = within(orders()[0]!).getByRole('heading').textContent!
    fireEvent.click(within(orders()[0]!).getByRole('button', { name: 'Mark as sent' }))
    expect(screen.getByRole('heading', { name: 'Sent orders' })).toBeTruthy()
    expect(orders().length).toBeLessThanOrEqual(before)
    expect(within(screen.getByRole('heading', { name: 'Sent orders' }).closest('section')!).getByText(name)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mark received' }))
    expect(screen.queryByRole('heading', { name: 'Sent orders' })).toBeNull()
  })
  it('copies the supplier message', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    openApp()
    tab('Orders')
    fireEvent.click(within(orders()[0]!).getByRole('button', { name: 'Copy message' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect((writeText.mock.calls[0] as unknown as [string])[0]).toMatch(/Please supply/)
  })
})

describe('products', () => {
  it('filters by status and by search', () => {
    openApp()
    tab('Products')
    const all = screen.getAllByRole('row').length
    fireEvent.click(screen.getByRole('button', { name: /^Out of stock/ }))
    expect(screen.getAllByRole('row').length).toBeLessThan(all)
    fireEvent.click(screen.getByRole('button', { name: /^All / }))
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'zzzz-nothing' } })
    expect(screen.queryAllByRole('row').length).toBeLessThanOrEqual(1)
    fireEvent.change(screen.getByLabelText('Search products'), { target: { value: 'rice' } })
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1)
  })
})

describe('settings', () => {
  it('changes the service level and lists suppliers', () => {
    openApp()
    tab('Settings')
    expect(screen.getByRole('heading', { name: 'Suppliers' })).toBeTruthy()
    const slider = screen.getAllByRole('slider')[0]!
    fireEvent.change(slider, { target: { value: '99' } })
    expect((slider as HTMLInputElement).value).toBe('99')
  })
})

describe('your data (end to end)', () => {
  it('rejects a broken file with line numbers and loads nothing', async () => {
    openApp()
    tab('Your data')
    fireEvent.click(screen.getByRole('button', { name: 'Try a broken file' }))
    fireEvent.click(screen.getByRole('button', { name: 'Analyse' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/Sales line/)
    expect(alert.textContent).toMatch(/14 days|YYYY-MM-DD/)
    tab('Today')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Greenleaf Pantry/)
  })
  it('disables Analyse until both files are filled', () => {
    openApp()
    tab('Your data')
    expect((screen.getByRole('button', { name: 'Analyse' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('loads sample files, analyses them and shows them on Today', async () => {
    openApp()
    tab('Your data')
    fireEvent.click(screen.getByRole('button', { name: 'Fill with sample files' }))
    expect((screen.getByLabelText('Sales CSV') as HTMLTextAreaElement).value).toMatch(/^date,sku,qty/)
    fireEvent.click(screen.getByRole('button', { name: 'Analyse' }))
    const ok = await screen.findByText(/products need ordering/)
    expect(ok.textContent).toMatch(/analysed in your browser/)
    fireEvent.click(screen.getAllByRole('button', { name: 'See today' })[0]!)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Today at Your shop/)
    expect(screen.getByText(/your uploaded data/)).toBeTruthy()
  })
  it('loads a small custom shop typed by hand', async () => {
    const d = demoDataset()
    const only = d.skus[0]!
    const sales = ['date,sku,qty', ...d.sales.filter((s) => s.sku === only.id).map((s) => `${new Date(Date.parse(d.startDate + 'T00:00:00Z') + s.day * 86400000).toISOString().slice(0, 10)},${s.sku},${s.qty}`)].join('\n')
    openApp()
    tab('Your data')
    fireEvent.change(screen.getByLabelText('Sales CSV'), { target: { value: sales } })
    fireEvent.change(screen.getByLabelText('Stock CSV'), { target: { value: `sku,name,stock,cost,price\n${only.id},Only thing,1,10,14` } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyse' }))
    await screen.findByText(/Loaded 1 products/)
    fireEvent.click(screen.getAllByRole('button', { name: 'See today' })[0]!)
    expect(screen.getByText(/1 products/)).toBeTruthy()
  })
  it('goes back to the sample shop', async () => {
    openApp()
    tab('Your data')
    fireEvent.change(screen.getByLabelText('Sales CSV'), { target: { value: salesCsv(demoDataset()) } })
    fireEvent.change(screen.getByLabelText('Stock CSV'), { target: { value: stockCsv(demoDataset()) } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyse' }))
    await screen.findByText(/Loaded/)
    fireEvent.click(screen.getByRole('button', { name: 'Back to the sample shop' }))
    tab('Today')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Greenleaf Pantry/)
  })
})
