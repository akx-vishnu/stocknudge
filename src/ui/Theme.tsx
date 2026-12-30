import { useEffect, useState } from 'react'

export function Theme() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem('stocknudge-theme')
    const prefers = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
    setDark(saved ? saved === 'dark' : prefers)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  return (
    <button
      className="btn ghost small"
      aria-pressed={dark}
      onClick={() => {
        setDark(!dark)
        try {
          localStorage.setItem('stocknudge-theme', !dark ? 'dark' : 'light')
        } catch {
          /* storage blocked */
        }
      }}
    >
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
