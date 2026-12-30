import { Footer } from './Footer.js'
import { Logo } from './Logo.js'
import { Theme } from './Theme.js'

const SITE = 'https://akshajvnair.vercel.app'

const PROBLEMS = [
  ['Empty shelves on your best sellers', 'Small shops lose 4 to 8% of sales to stockouts. The product that sells every day is the one that runs out on a Saturday.'],
  ['Cash sitting in boxes', 'The saffron you bought "just in case" and the 160 days of garam masala tie up money you need for rent and for the things that do sell.'],
  ['Hours in a spreadsheet', 'Counting shelves, guessing quantities and writing the same WhatsApp order to four suppliers every week.'],
] as const

const STEPS = [
  ['Upload last months of sales', 'A CSV from your billing app or a spreadsheet. Date, product, quantity. We handle the rest.'],
  ['Get a plan for every product', 'How fast it sells on each weekday, how late the supplier usually is, how much safety stock your service level needs.'],
  ['Send the order in one click', 'A draft order per supplier with minimums checked. Copy the message, download the CSV or print it.'],
] as const

const FEATURES = [
  ['Forecasts that know the weekend', 'Weekday patterns and a recent-sales trend, not a flat average.'],
  ['Safety stock you can explain', 'Open any product to see the numbers in plain words: lead time, swing, service level.'],
  ['Suppliers that are often late', 'Unreliable suppliers get a longer planning lead time so you reorder earlier.'],
  ['Minimum order checks', 'Short of the supplier minimum? We suggest items that are due soon to top it up.'],
  ['Dead and slow stock', 'See what has not sold for 45 days and how much cash it holds.'],
  ['A to C classes', 'Focus on the 20% of products that make 80% of your revenue.'],
] as const

const PLANS = [
  ['Corner shop', '₹0', 'Up to 150 products, 1 location, CSV import.', false],
  ['Growing store', '₹999 / mo', 'Unlimited products, supplier scorecards, weekly email brief.', true],
  ['Small chain', 'Talk to us', 'Several locations, billing-app integration, transfers between stores.', false],
] as const

export function Landing({ onStart }: { onStart: () => void }) {
  return (
    <div className="landing">
      <div className="wrap">
        <header className="nav">
          <Logo size={34} />
          <div className="links">
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <Theme />
            <button className="btn small" onClick={onStart}>
              Open the live demo
            </button>
          </div>
        </header>

        <section className="hero">
          <div>
            <span className="eyebrow">Reorder desk for small retailers</span>
            <h1>
              Never run out of what sells. <em>Never overbuy</em> what doesn&apos;t.
            </h1>
            <p className="lede">Upload your sales CSV and StockNudge tells you what to order today, how much, from whom, and what is quietly tying up your cash. No sign-up, no card.</p>
            <div className="cta">
              <button className="btn big" onClick={onStart}>
                Try it on a sample grocery
              </button>
              <a className="btn ghost big" href="#how">
                See how it works
              </a>
            </div>
            <ul className="proof">
              <li>
                <b>37</b> products planned in under a second
              </li>
              <li>
                <b>4</b> supplier orders drafted
              </li>
              <li>
                <b>0</b> spreadsheets
              </li>
            </ul>
          </div>
          <div className="mock" aria-hidden="true">
            <div className="mock-bar">
              <i />
              <i />
              <i />
              <span>Today at Greenleaf Pantry</span>
            </div>
            <div className="mock-kpis">
              <div>
                <small>Need ordering</small>
                <b>11</b>
              </div>
              <div>
                <small>Empty soon</small>
                <b className="bad">7</b>
              </div>
              <div>
                <small>Slow cash</small>
                <b>₹2.1L</b>
              </div>
            </div>
            <div className="mock-row">
              <span>Whole wheat atta 5 kg</span>
              <span className="badge s-stockout">Out of stock</span>
              <b>order 92</b>
            </div>
            <div className="mock-row">
              <span>Toned milk 500 ml</span>
              <span className="badge s-critical">Will run out first</span>
              <b>order 384</b>
            </div>
            <div className="mock-row">
              <span>Basmati rice 1 kg</span>
              <span className="badge s-reorder">Reorder now</span>
              <b>order 110</b>
            </div>
            <div className="mock-row">
              <span>Saffron 1 g</span>
              <span className="badge s-dead">Not selling</span>
              <b>₹2,310 stuck</b>
            </div>
          </div>
        </section>

        <section className="band" aria-labelledby="prob">
          <h2 id="prob">The three leaks in a small shop</h2>
          <div className="cards3">
            {PROBLEMS.map(([t, d]) => (
              <div className="card" key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="band" aria-labelledby="how-h">
          <h2 id="how-h">From a CSV to a purchase order in three steps</h2>
          <ol className="steps">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <span className="num">{i + 1}</span>
                <div>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="band" aria-labelledby="feat-h">
          <h2 id="feat-h">Built for how small shops actually buy</h2>
          <div className="cards3">
            {FEATURES.map(([t, d]) => (
              <div className="card" key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" className="band" aria-labelledby="price-h">
          <h2 id="price-h">Pricing (illustrative)</h2>
          <p className="muted center">This is a portfolio demo: nothing here can be bought. It shows how the product would be packaged.</p>
          <div className="cards3">
            {PLANS.map(([t, price, d, hot]) => (
              <div className={`card plan${hot ? ' hot' : ''}`} key={t}>
                <h3>{t}</h3>
                <b className="price">{price}</b>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="band final">
          <h2>Ready to see your own shelves?</h2>
          <p className="muted">Open the demo, then use &ldquo;Your data&rdquo; to analyse your own CSV.</p>
          <button className="btn big" onClick={onStart}>
            Open the live demo
          </button>
          <p className="build">
            Want something like this built for your business?{' '}
            <a href={SITE} target="_blank" rel="noopener noreferrer">
              Get in touch
            </a>
          </p>
        </section>
        <Footer />
      </div>
    </div>
  )
}
