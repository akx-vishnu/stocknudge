import { useEffect, useMemo, useReducer, useState } from 'react'
import { analyse } from '../domain/service.js'
import { initialState, reducer } from '../domain/store.js'
import { Footer } from './Footer.js'
import { Import } from './Import.js'
import { Landing } from './Landing.js'
import { Logo } from './Logo.js'
import { Reorder } from './Reorder.js'
import { Settings } from './Settings.js'
import { SkuPanel } from './SkuPanel.js'
import { Stock } from './Stock.js'
import { Theme } from './Theme.js'
import { Today } from './Today.js'

export type View = 'today' | 'reorder' | 'stock' | 'import' | 'settings'
const VIEWS: { id: View; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'reorder', label: 'Orders' },
  { id: 'stock', label: 'Products' },
  { id: 'import', label: 'Your data' },
  { id: 'settings', label: 'Settings' },
]

function readHash(): View | null {
  const h = typeof location === 'undefined' ? '' : location.hash.replace(/^#\/?/, '')
  return (VIEWS.find((v) => v.id === h)?.id as View | undefined) ?? (h === 'app' ? 'today' : null)
}

export function App() {
  const [view, setView] = useState<View | null>(readHash)
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [open, setOpen] = useState<string | null>(null)
  const a = useMemo(() => analyse(state.data, state.settings, state.overrides), [state.data, state.settings, state.overrides])

  useEffect(() => {
    const on = () => setView(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = (v: View | null) => {
    setView(v)
    if (typeof history !== 'undefined') history.replaceState(null, '', v ? `#/${v}` : location.pathname)
    window.scrollTo?.(0, 0)
  }

  if (view === null) return <Landing onStart={() => go('today')} />
  const plan = open ? a.plans.find((p) => p.sku.id === open) : undefined
  const badge = a.summary.counts.stockout! + a.summary.counts.critical!
  return (
    <div className="app">
      <header className="app-chrome topbar">
        <div className="wrap bar">
          <button className="logo-btn" onClick={() => go(null)} aria-label="StockNudge home">
            <Logo />
          </button>
          <nav aria-label="Main">
            {VIEWS.map((v) => (
              <button key={v.id} className={`tab${view === v.id ? ' on' : ''}`} aria-current={view === v.id ? 'page' : undefined} onClick={() => go(v.id)}>
                {v.label}
                {v.id === 'reorder' && a.orders.length > 0 && <span className="count">{a.orders.length}</span>}
                {v.id === 'today' && badge > 0 && <span className="count bad">{badge}</span>}
              </button>
            ))}
          </nav>
          <Theme />
        </div>
      </header>
      <main className="wrap main">
        {view === 'today' && <Today state={state} a={a} onOpen={setOpen} go={(v) => go(v)} />}
        {view === 'reorder' && <Reorder state={state} a={a} dispatch={dispatch} onOpen={setOpen} />}
        {view === 'stock' && <Stock a={a} data={state.data} onOpen={setOpen} />}
        {view === 'import' && <Import state={state} dispatch={dispatch} done={() => go('today')} />}
        {view === 'settings' && <Settings state={state} dispatch={dispatch} />}
      </main>
      {plan && <SkuPanel plan={plan} data={state.data} onClose={() => setOpen(null)} />}
      <div className="wrap app-chrome">
        <Footer />
      </div>
    </div>
  )
}
