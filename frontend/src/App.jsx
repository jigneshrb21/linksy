import { useCallback, useEffect, useState } from 'react'
import { getUrls, shortenUrl } from './services/api'
import './App.css'

const base = (import.meta.env.VITE_PUBLIC_SHORT_URL_BASE || window.location.origin).replace(/\/$/, '')
const isExpired = value => Boolean(value) && new Date(value).getTime() < Date.now()
const formatDate = value => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function App() {
  const [form, setForm] = useState({ url: '', alias: '', expiry: '' })
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await getUrls()
      setLinks(Array.isArray(data) ? data : [])
      setListError('')
    } catch (e) {
      setListError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  // Fetch once on mount; state is only set after the request resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])

  const field = name => ({ value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }) })

  async function submit(event) {
    event.preventDefault()
    setError('')
    setResult('')
    const url = form.url.trim()
    if (!/^https?:\/\//i.test(url)) return setError('Start the link with http:// or https://')
    setBusy(true)
    try {
      const data = await shortenUrl({
        originalUrl: url,
        customAlias: form.alias.trim(),
        expiryDate: form.expiry && `${form.expiry}T23:59:59`,
      })
      if (!data?.shortUrl) throw new Error('The server did not return a short link. Try again.')
      setResult(data.shortUrl)
      setForm({ url: '', alias: '', expiry: '' })
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
      setTimeout(() => setCopied(''), 1800)
    } catch {
      setError('Could not copy. Select the link and copy it manually.')
    }
  }

  const query = search.trim().toLowerCase()
  const shown = links
      .filter(l => `${l.originalUrl} ${l.shortCode}`.toLowerCase().includes(query))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))

  return (
      <>
        <header className="hero">
          <nav><a href="/" className="brand">linksy</a><a href="#links">My links</a></nav>
          <h1>Make long links short</h1>
          <p>Paste a link, get a short one you can share anywhere.</p>
        </header>

        <main>
          <form className="card" onSubmit={submit}>
            <label htmlFor="url">Long link</label>
            <input id="url" type="url" required maxLength={2048} placeholder="https://example.com/a/very/long/address" {...field('url')} />
            <div className="options">
              <div>
                <label htmlFor="alias">Alias (optional)</label>
                <input id="alias" maxLength={32} pattern="[a-zA-Z0-9_\-]*" title="Letters, numbers, - and _ only" placeholder="my-link" {...field('alias')} />
              </div>
              <div>
                <label htmlFor="expiry">Expires on (optional)</label>
                <input id="expiry" type="date" min={new Date().toLocaleDateString('en-CA')} {...field('expiry')} />
              </div>
            </div>
            <button className="primary" disabled={busy}>{busy ? 'Shortening…' : 'Shorten link'}</button>
            {error && <p className="error" role="alert">{error}</p>}
            {result && (
                <div className="result" role="status">
                  <a href={result} target="_blank" rel="noreferrer">{result}</a>
                  <button type="button" onClick={() => copy(result)}>{copied === result ? 'Copied' : 'Copy'}</button>
                </div>
            )}
          </form>

          <section id="links">
            <div className="list-head">
              <h2>My links</h2>
              <input type="search" aria-label="Search links" placeholder="Search links" value={search} onChange={e => setSearch(e.target.value)} />
              <button type="button" onClick={load}>Refresh</button>
            </div>
            {listError && <p className="error" role="alert">{listError}</p>}
            {loading && <p className="empty">Loading your links…</p>}
            {!loading && !listError && !shown.length && (
                <p className="empty">{query ? 'No links match your search.' : 'No links yet. Shorten your first one above.'}</p>
            )}
            <ul>
              {shown.map(l => {
                const short = `${base}/${l.shortCode}`
                return (
                    <li key={l.shortCode}>
                      <div className="info">
                        <a href={short} target="_blank" rel="noreferrer">{short.replace(/^https?:\/\//, '')}</a>
                        <span title={l.originalUrl}>{l.originalUrl}</span>
                      </div>
                      <small>
                        {Number(l.clickCount) || 0} clicks
                        {l.expiryDate && <em>{isExpired(l.expiryDate) ? 'Expired' : `Expires ${formatDate(l.expiryDate)}`}</em>}
                      </small>
                      <button type="button" onClick={() => copy(short)}>{copied === short ? 'Copied' : 'Copy'}</button>
                    </li>
                )
              })}
            </ul>
          </section>
        </main>
      </>
  )
}