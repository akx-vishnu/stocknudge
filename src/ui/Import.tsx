import { useState } from 'react'
import { fetchBrief, type Source } from '../api.js'
import { buildDataset } from '../domain/csv.js'
import { demoDataset, salesCsv, stockCsv } from '../domain/seed.js'
import type { Action, State } from '../domain/store.js'

const MINI_SALES = 'date,sku,qty\n2026-12-01,TEA,6\n2026-12-02,TEA,0x\n2026-12-03,TEA,9\n12/04/2026,TEA,4\n2026-12-05,,3'

export function Import({ state, dispatch, done }: { state: State; dispatch: (a: Action) => void; done: () => void }) {
  const [sales, setSales] = useState('')
  const [stock, setStock] = useState('')
  const [busy, setBusy] = useState(false)
  const [issues, setIssues] = useState<string[]>([])
  const [info, setInfo] = useState<string | null>(null)

  async function run() {
    setBusy(true)
    setIssues([])
    setInfo(null)
    try {
      const { data, errors } = buildDataset(sales, stock, 'Your shop')
      if (!data) {
        setIssues(errors.map((e) => e.message))
        return
      }
      const { result, source } = await fetchBrief({ sales, stock }, state.settings)
      setIssues([...errors.map((e) => e.message), ...result.warnings.filter((w) => !errors.some((e) => e.message === w))].slice(0, 12))
      setInfo(`${result.ordersToday} products need ordering (${via(source)}). Loaded ${data.skus.length} products and ${data.sales.length.toLocaleString('en-IN')} sale lines.`)
      dispatch({ type: 'load', data })
    } catch (e) {
      setIssues([e instanceof Error ? e.message : 'Something went wrong reading the files.'])
    } finally {
      setBusy(false)
    }
  }

  function readFile(file: File | undefined, set: (s: string) => void) {
    if (!file) return
    if (file.size > 3_000_000) return setIssues(['That file is larger than 3 MB. The demo handles up to about 60,000 rows.'])
    file.text().then(set, () => setIssues(['Could not read that file.']))
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Use your own numbers</h1>
          <p className="muted">Paste or upload two CSV files. Your data stays in this browser tab unless the analysis runs on the demo server, which does not store it.</p>
        </div>
        <div className="row-gap">
          <button
            className="btn ghost small"
            onClick={() => {
              const d = demoDataset()
              setSales(salesCsv(d))
              setStock(stockCsv(d))
              setIssues([])
              setInfo('Sample files filled in. Press Analyse to load them.')
            }}
          >
            Fill with sample files
          </button>
          <button
            className="btn ghost small"
            onClick={() => {
              setSales(MINI_SALES)
              setStock('sku,stock\nTEA,10')
              setIssues([])
              setInfo(null)
            }}
          >
            Try a broken file
          </button>
        </div>
      </div>
      <div className="grid2">
        <section className="card">
          <h2>1. Sales</h2>
          <p className="muted small-note">
            Columns: <code>date,sku,qty</code> (YYYY-MM-DD). At least 14 days.
          </p>
          <label className="sr" htmlFor="sales-text">
            Sales CSV
          </label>
          <textarea id="sales-text" className="input mono" rows={9} value={sales} onChange={(e) => setSales(e.target.value)} placeholder={'date,sku,qty\n2026-12-01,TEA-250,6'} spellCheck={false} />
          <label className="btn ghost small filebtn">
            Upload sales.csv
            <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => readFile(e.target.files?.[0], setSales)} />
          </label>
        </section>
        <section className="card">
          <h2>2. Stock on the shelf</h2>
          <p className="muted small-note">
            Needs <code>sku,stock</code>. Optional: <code>name, cost, price, pack, supplier, lead_days, on_order</code>.
          </p>
          <label className="sr" htmlFor="stock-text">
            Stock CSV
          </label>
          <textarea id="stock-text" className="input mono" rows={9} value={stock} onChange={(e) => setStock(e.target.value)} placeholder={'sku,name,stock,cost,price,pack,supplier,lead_days\nTEA-250,Strong tea 250 g,72,92,118,12,Malabar Wholesale,2'} spellCheck={false} />
          <label className="btn ghost small filebtn">
            Upload stock.csv
            <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => readFile(e.target.files?.[0], setStock)} />
          </label>
        </section>
      </div>
      <div className="row-gap">
        <button className="btn big" onClick={run} disabled={busy || !sales.trim() || !stock.trim()}>
          {busy ? 'Analysing…' : 'Analyse'}
        </button>
        {!state.isDemo && (
          <>
            <button className="btn ghost" onClick={done}>
              See today
            </button>
            <button className="btn ghost" onClick={() => dispatch({ type: 'reset' })}>
              Back to the sample shop
            </button>
          </>
        )}
      </div>
      {info && (
        <div className="note ok" role="status">
          {info}{' '}
          {!state.isDemo && (
            <button className="btn small" onClick={done}>
              See today
            </button>
          )}
        </div>
      )}
      {issues.length > 0 && (
        <div className="note bad" role="alert">
          <b>{issues.length} thing{issues.length === 1 ? '' : 's'} to fix or check</b>
          <ul>
            {issues.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

const via = (s: Source) => (s === 'server' ? 'analysed by the serverless API' : 'analysed in your browser')
