import { useCallback, useEffect, useState } from 'react'
import { deleteUrl, getUrls } from './services/api'

const base = (import.meta.env.VITE_PUBLIC_SHORT_URL_BASE || window.location.origin).replace(/\/$/, '')
const isExpired = value => Boolean(value) && new Date(value).getTime() < Date.now()
const formatDate = value => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function MyLinks({ copy, copied }) {
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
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

  async function remove(shortCode) {
    if (!window.confirm('Delete this link? Anyone who has it will no longer be able to open it.')) return
    try {
      await deleteUrl(shortCode)
      await load()
    } catch (e) {
      setListError(e.message)
    }
  }

  const query = search.trim().toLowerCase()
  const shown = links
      .filter(l => `${l.originalUrl} ${l.shortCode}`.toLowerCase().includes(query))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))

  return (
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
        {links.length > 0 && (
            <dl className="stats">
              <div><dt>Links</dt><dd>{links.length}</dd></div>
              <div><dt>Total clicks</dt><dd>{links.reduce((sum, l) => sum + (Number(l.clickCount) || 0), 0)}</dd></div>
              <div><dt>Active</dt><dd>{links.filter(l => !isExpired(l.expiryDate)).length}</dd></div>
            </dl>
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
                    {Number(l.clickCount) || 0} {Number(l.clickCount) === 1 ? 'click' : 'clicks'}
                    {l.expiryDate && <em>{isExpired(l.expiryDate) ? 'Expired' : `Expires ${formatDate(l.expiryDate)}`}</em>}
                  </small>
                  <button type="button" onClick={() => copy(short)}>{copied === short ? 'Copied' : 'Copy'}</button>
                  <button type="button" className="danger" onClick={() => remove(l.shortCode)}>Delete</button>
                </li>
            )
          })}
        </ul>
      </section>
  )
}