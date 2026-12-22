import { useCallback, useEffect, useMemo, useState } from 'react'
import { getUrls, shortenUrl } from './services/api'
import './App.css'

const navItems = [
  { id: 'overview', label: 'Overview', icon: '▦' },
  { id: 'links', label: 'My links', icon: '↗' },
]

function Icon({ children, className = '' }) {
  return <span aria-hidden="true" className={`icon ${className}`}>{children}</span>
}

function formatDate(value) {
  if (!value) return 'Never'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function isExpired(value) {
  return value && new Date(value).getTime() < Date.now()
}

function App() {
  const [activePage, setActivePage] = useState('overview')
  const [urls, setUrls] = useState([])
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem('linksy-admin-key') || '')
  const [keyInput, setKeyInput] = useState('')
  const [authError, setAuthError] = useState('')
  const [checkingKey, setCheckingKey] = useState(false)
  const [loadingUrls, setLoadingUrls] = useState(true)
  const [refreshError, setRefreshError] = useState('')
  const [originalUrl, setOriginalUrl] = useState('')
  const [customAlias, setCustomAlias] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState('')
  const [createdUrl, setCreatedUrl] = useState('')
  const [copied, setCopied] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const loadUrls = useCallback(async () => {
    if (!adminKey) return
    setLoadingUrls(true)
    setRefreshError('')
    try {
      const data = await getUrls(adminKey)
      setUrls(Array.isArray(data) ? data : [])
    } catch (error) {
      if (error.message?.includes('Invalid workspace access key')) {
        sessionStorage.removeItem('linksy-admin-key')
        setAdminKey('')
        setAuthError('That workspace key was not accepted. Please try again.')
      } else {
        setRefreshError(error.message || 'Could not load your links.')
      }
    } finally {
      setLoadingUrls(false)
    }
  }, [adminKey])

  // Fetching on mount and on key change is intentional; loadUrls manages its own loading state.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadUrls() }, [loadUrls])

  const totalClicks = useMemo(() => urls.reduce((sum, item) => sum + (Number(item.clickCount) || 0), 0), [urls])
  const activeCount = useMemo(() => urls.filter(item => !isExpired(item.expiryDate)).length, [urls])
  const filteredUrls = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...urls]
        .filter(item => {
          const matchesQuery = !query || item.originalUrl?.toLowerCase().includes(query) || item.shortCode?.toLowerCase().includes(query)
          const expired = isExpired(item.expiryDate)
          const matchesFilter = filter === 'all' || (filter === 'active' && !expired) || (filter === 'expired' && expired)
          return matchesQuery && matchesFilter
        })
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  }, [urls, search, filter])

  const shortUrlBase = (import.meta.env.VITE_PUBLIC_SHORT_URL_BASE || window.location.origin).replace(/\/$/, '')
  const shortUrlFor = code => `${shortUrlBase}/${code}`

  async function handleUnlock(event) {
    event.preventDefault()
    const candidate = keyInput.trim()
    if (!candidate) return
    setCheckingKey(true)
    setAuthError('')
    try {
      const data = await getUrls(candidate)
      sessionStorage.setItem('linksy-admin-key', candidate)
      setAdminKey(candidate)
      setUrls(Array.isArray(data) ? data : [])
      setKeyInput('')
    } catch (error) {
      setAuthError(error.message || 'Unable to verify workspace key.')
    } finally {
      setCheckingKey(false)
    }
  }

  async function copyText(value, key) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      window.setTimeout(() => setCopied(current => current === key ? '' : current), 1800)
    } catch {
      setFormError('Clipboard access is unavailable. Copy the link manually.')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setCreatedUrl('')
    const trimmedUrl = originalUrl.trim()
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setFormError('Enter a complete URL starting with https:// or http://.')
      return
    }
    setCreating(true)
    try {
      const expiry = expiryDate ? `${expiryDate}T23:59:59` : undefined
      const data = await shortenUrl({ originalUrl: trimmedUrl, customAlias: customAlias.trim() || undefined, expiryDate: expiry })
      const result = typeof data === 'string' ? data : data?.shortUrl
      if (!result) throw new Error('The server did not return a short URL.')
      setCreatedUrl(result)
      setOriginalUrl('')
      setCustomAlias('')
      setExpiryDate('')
      setShowAdvanced(false)
      await loadUrls()
    } catch (error) {
      setFormError(error.message || 'Unable to create your short link.')
    } finally {
      setCreating(false)
    }
  }

  function openPage(page) {
    setActivePage(page)
    if (page === 'links') setSearch('')
  }

  if (!adminKey) {
    return (
        <main className="auth-screen">
          <form className="auth-card" onSubmit={handleUnlock}>
            <a className="brand auth-brand" href="#home"><span className="brand-mark">L</span><span>linksy<span className="brand-period">.</span></span></a>
            <div className="eyebrow">PRIVATE WORKSPACE</div>
            <h1>Welcome back<span className="heading-dot">.</span></h1>
            <p>Enter your workspace access key to view and manage your links.</p>
            <label className="field-label" htmlFor="workspace-key">Workspace access key</label>
            <input id="workspace-key" className="auth-input" type="password" autoComplete="current-password" value={keyInput} onChange={e => setKeyInput(e.target.value)} placeholder="Enter your access key" required />
            {authError && <div className="inline-error" role="alert">{authError}</div>}
            <button className="primary-button auth-submit" type="submit" disabled={checkingKey || !keyInput.trim()}>{checkingKey ? <><span className="spinner"/> Verifying…</> : <>Unlock workspace <Icon>→</Icon></>}</button>
            <small>Your key is kept only in this browser session.</small>
          </form>
        </main>
    )
  }

  return (
      <div className="app-shell">
        <aside className="sidebar">
          <a className="brand" href="#home" onClick={() => openPage('overview')} aria-label="Linksy home">
            <span className="brand-mark">L</span><span>linksy<span className="brand-period">.</span></span>
          </a>
          <div className="workspace-label">WORKSPACE</div>
          <div className="workspace-switcher"><span className="workspace-avatar">J</span><span><strong>My workspace</strong><small>Free workspace</small></span><span className="chevron">⌄</span></div>
          <nav className="main-nav" aria-label="Main navigation">
            {navItems.map(item => <button key={item.id} className={`nav-item ${activePage === item.id ? 'selected' : ''}`} onClick={() => openPage(item.id)}><Icon>{item.icon}</Icon>{item.label}</button>)}
          </nav>
          <div className="sidebar-bottom">
            <div className="upgrade-card"><span className="upgrade-spark">✦</span><strong>Make every link count.</strong><p>Your links, organized in one simple place.</p><span className="plan-pill">LINKSY WORKSPACE</span></div>
            <div className="profile-row"><span className="profile-avatar">JA</span><span><strong>Workspace owner</strong><small>Personal account</small></span><button className="lock-button" onClick={() => { sessionStorage.removeItem('linksy-admin-key'); setAdminKey(''); setUrls([]) }} aria-label="Lock workspace" title="Lock workspace">↪</button></div>
          </div>
        </aside>

        <main className="main-content">
          <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{activePage === 'links' ? 'My links' : 'Overview'}</strong></div><div className="topbar-actions"><span className="status-dot"/> Private workspace <span className="topbar-divider"/><button className="help-button" onClick={() => window.open('https://github.com/jigneshrb21/linksy', '_blank', 'noopener,noreferrer')}>Help & docs <Icon>↗</Icon></button></div></header>

          <div className="content-wrap">
            {activePage === 'overview' ? (
                <>
                  <section className="welcome-row"><div><div className="eyebrow">YOUR LINK WORKSPACE</div><h1>Good links start here<span className="heading-dot">.</span></h1><p className="page-subtitle">Create, manage, and keep track of all your links in one place.</p></div><button className="refresh-button" onClick={loadUrls} disabled={loadingUrls}><Icon>↻</Icon> Refresh data</button></section>
                  <section className="shorten-panel">
                    <div className="panel-heading"><div className="panel-icon"><Icon>↗</Icon></div><div><h2>Shorten a long URL</h2><p>Make your links concise, clear, and ready to share.</p></div><span className="secure-label"><Icon>♧</Icon> Fast & secure</span></div>
                    <form onSubmit={handleSubmit}>
                      <label className="field-label" htmlFor="long-url">Destination URL</label>
                      <div className="url-input-wrap"><Icon>↗</Icon><input id="long-url" type="url" value={originalUrl} onChange={e => setOriginalUrl(e.target.value)} placeholder="https://your-very-long-link.com/goes-here" required /></div>
                      <button type="button" className="advanced-toggle" onClick={() => setShowAdvanced(value => !value)}><Icon>⚙</Icon> Customize your link <span>{showAdvanced ? '−' : '+'}</span></button>
                      {showAdvanced && <div className="advanced-fields"><div className="field-group"><label className="field-label" htmlFor="custom-alias">Custom back-half <span className="optional">Optional</span></label><div className="alias-input"><span>{window.location.host}/</span><input id="custom-alias" value={customAlias} onChange={e => setCustomAlias(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))} placeholder="your-alias" maxLength={32}/></div><small>Use letters, numbers, hyphens, and underscores.</small></div><div className="field-group"><label className="field-label" htmlFor="expiry-date">Expiration date <span className="optional">Optional</span></label><input className="date-input" id="expiry-date" type="date" min={new Date().toISOString().slice(0, 10)} value={expiryDate} onChange={e => setExpiryDate(e.target.value)}/><small>Link becomes unavailable after this date.</small></div></div>}
                      {formError && <div className="inline-error" role="alert"><Icon>!</Icon>{formError}</div>}
                      <div className="form-footer"><span><Icon>🔒</Icon> Your original URL stays safe with us.</span><button className="primary-button" type="submit" disabled={creating || !originalUrl.trim()}>{creating ? <><span className="spinner"/> Creating link…</> : <>Shorten link <Icon>→</Icon></>}</button></div>
                    </form>
                    {createdUrl && <div className="created-result" role="status"><div className="success-icon">✓</div><div className="created-copy"><strong>Your short link is ready</strong><a href={createdUrl} target="_blank" rel="noreferrer">{createdUrl}</a></div><button className="copy-result" onClick={() => copyText(createdUrl, 'new')}>{copied === 'new' ? 'Copied ✓' : 'Copy link'}</button></div>}
                  </section>

                  <section className="stats-grid" aria-label="Link statistics">
                    <article className="stat-card"><div className="stat-top"><span>Total links</span><span className="stat-icon violet">↗</span></div><div className="stat-value">{loadingUrls ? '—' : urls.length.toLocaleString()}</div><div className="stat-foot">Links created in your workspace</div></article>
                    <article className="stat-card"><div className="stat-top"><span>Total clicks</span><span className="stat-icon blue">⌁</span></div><div className="stat-value">{loadingUrls ? '—' : totalClicks.toLocaleString()}</div><div className="stat-foot">Tracked visits across your links</div></article>
                    <article className="stat-card"><div className="stat-top"><span>Active links</span><span className="stat-icon green">✓</span></div><div className="stat-value">{loadingUrls ? '—' : activeCount.toLocaleString()}</div><div className="stat-foot">Links that have not expired</div></article>
                  </section>

                  <section className="recent-section"><div className="section-heading"><div><h2>Recently created</h2><p>Your latest shortened links at a glance.</p></div><button className="text-button" onClick={() => openPage('links')}>View all links <Icon>→</Icon></button></div>{refreshError && <div className="inline-error"><Icon>!</Icon>{refreshError}</div>}<LinksTable urls={filteredUrls.slice(0, 5)} loading={loadingUrls} copied={copied} onCopy={copyText} shortUrlFor={shortUrlFor}/></section>
                </>
            ) : (
                <>
                  <section className="welcome-row"><div><div className="eyebrow">LINK MANAGEMENT</div><h1>My links<span className="heading-dot">.</span></h1><p className="page-subtitle">All your shortened URLs, together in one place.</p></div><button className="primary-button" onClick={() => openPage('overview')}>＋ Create new link</button></section>
                  <section className="stats-grid compact-stats"><article className="stat-card"><div className="stat-top"><span>Total links</span><span className="stat-icon violet">↗</span></div><div className="stat-value">{loadingUrls ? '—' : urls.length}</div></article><article className="stat-card"><div className="stat-top"><span>Total clicks</span><span className="stat-icon blue">⌁</span></div><div className="stat-value">{loadingUrls ? '—' : totalClicks.toLocaleString()}</div></article><article className="stat-card"><div className="stat-top"><span>Active links</span><span className="stat-icon green">✓</span></div><div className="stat-value">{loadingUrls ? '—' : activeCount}</div></article></section>
                  <section className="recent-section all-links-section"><div className="section-heading"><div><h2>All links</h2><p>Search and manage your shortened URLs.</p></div><button className="refresh-button" onClick={loadUrls} disabled={loadingUrls}><Icon>↻</Icon> Refresh</button></div><div className="table-toolbar"><div className="search-box"><Icon>⌕</Icon><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search destination or short code…" aria-label="Search links"/></div><select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter links"><option value="all">All links</option><option value="active">Active</option><option value="expired">Expired</option></select></div>{refreshError && <div className="inline-error"><Icon>!</Icon>{refreshError}</div>}<LinksTable urls={filteredUrls} loading={loadingUrls} copied={copied} onCopy={copyText} shortUrlFor={shortUrlFor}/></section>
                </>
            )}
            <footer className="footer"><span>© {new Date().getFullYear()} Linksy. Built to make links simpler.</span><span>Simple links. Better sharing.</span></footer>
          </div>
        </main>
      </div>
  )
}

function LinksTable({ urls, loading, copied, onCopy, shortUrlFor }) {
  if (loading) return <div className="table-state"><span className="spinner dark-spinner"/> Loading your links…</div>
  if (!urls.length) return <div className="table-state empty-state"><span className="empty-icon">↗</span><strong>No links to show yet</strong><span>Your shortened links will appear here after you create one.</span></div>
  return <div className="table-scroll"><table className="links-table"><thead><tr><th>SHORT LINK</th><th>DESTINATION</th><th>CREATED</th><th>CLICKS</th><th>STATUS</th><th aria-label="Actions"/></tr></thead><tbody>{urls.map(item => {
    const shortUrl = shortUrlFor(item.shortCode)
    const expired = isExpired(item.expiryDate)
    return <tr key={item.shortCode}><td><div className="short-cell"><span className="link-symbol">↗</span><a href={shortUrl} target="_blank" rel="noreferrer">{shortUrl}</a></div></td><td><span className="destination" title={item.originalUrl}>{item.originalUrl}</span></td><td className="date-cell">{formatDate(item.createdAt)}</td><td className="click-cell">{(Number(item.clickCount) || 0).toLocaleString()}</td><td><span className={`status-pill ${expired ? 'expired' : 'active'}`}><i/>{expired ? 'Expired' : 'Active'}</span></td><td><button className="row-copy" onClick={() => onCopy(shortUrl, item.shortCode)} aria-label={`Copy ${shortUrl}`} title="Copy short link">{copied === item.shortCode ? '✓' : '▢'}</button></td></tr>
  })}</tbody></table></div>
}

export default App