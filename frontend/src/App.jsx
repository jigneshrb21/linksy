import { useEffect, useState } from 'react'
import { shortenUrl } from './services/api'
import { getClient } from './auth'
import Account, { NewPassword } from './Account'
import Dashboard from './Dashboard'
import './App.css'


export default function App() {
  const [form, setForm] = useState({ url: '', alias: '', expiry: '' })
  const [user, setUser] = useState(null)
  const [recovering, setRecovering] = useState(false)
  const [page, setPage] = useState(window.location.hash)

  useEffect(() => {
    const change = () => { setPage(window.location.hash); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    let subscription
    getClient().then(client => {
      subscription = client?.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') setRecovering(true)
        setUser(session?.user ?? null)
      }).data.subscription
    })
    return () => subscription?.unsubscribe()
  }, [])

  // Google accounts provide a full name; email accounts fall back to the part before @.
  const name = (user?.user_metadata?.full_name || user?.email || '').split(/[ @]/)[0]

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

  const leave = () => { setRecovering(false); window.location.hash = '' }

  if (recovering || (page === '#login' && !user)) {
    return (
        <div className="auth-page">
          <a href="#" className="brand" onClick={leave}>linksy</a>
          {recovering ? <NewPassword done={leave} /> : <Account />}
          <a href="#" onClick={leave}>Back to home</a>
        </div>
    )
  }

  const header = (
      <header className="topbar">
        <nav>
          <a href="#" className="brand">linksy</a>
          {user ? (
              <div className="who">
                <a href="#dashboard" className="profile" title="Open your dashboard">
                  <span className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
                  <span className="hello">Welcome, <b>{name}</b></span>
                </a>
                <button type="button" onClick={async () => { await (await getClient()).auth.signOut(); leave() }}>Sign out</button>
              </div>
          ) : <a href="#login">Sign in</a>}
        </nav>
      </header>
  )

  if (page === '#dashboard' && user) {
    return (
        <>
          {header}
          <Dashboard user={user} name={name} copy={copy} copied={copied} />
        </>
    )
  }

  return (
      <>

        {header}

        <div className="hero">
          <svg className="routes" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {[40, 130, 220, 310, 400, 490].map((y, i) => (
                <path key={y} style={{ animationDelay: `${i * -1.3}s` }} d={`M-20 ${y} C 380 ${y}, 520 ${520 - y}, 860 260 S 1200 260, 1460 260`} />
            ))}
          </svg>
          <div className="wrap">
            <div>
              <h1>Long links,<br /><span>made short.</span></h1>
              <p>Shorten an address, give it a name you will remember, and see every click.</p>
            </div>
            <div className="flow" aria-hidden="true">
              <code>college.edu/departments/computer/2026/final-report.pdf</code>
              <code>forms.example.com/d/e/1FAIpQLSd9/viewform?usp=sharing</code>
              <code>drive.example.com/file/d/8Hk2mQ/view?usp=drive_link</code>
              <i />
              <strong>linksy/report</strong>
            </div>
          </div>
        </div>

        <main>
          <form className="card" onSubmit={submit}>
            <label htmlFor="url">Long link</label>
            <div className="bar">
              <input id="url" type="url" required maxLength={2048} placeholder="Paste your long link" {...field('url')} />
              <button className="primary" disabled={busy}>{busy ? <><i className="spin" />Shortening</> : 'Shorten'}</button>
            </div>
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
            {error && <p className="error" role="alert">{error}</p>}
            {result && (
                <div className="result" role="status">
                  <a href={result} target="_blank" rel="noreferrer">{result}</a>
                  <button type="button" onClick={() => copy(result)}>{copied === result ? 'Copied' : 'Copy'}</button>
                </div>
            )}
          </form>

          <p className="empty">
            {user ? <a href="#dashboard">Open your dashboard to manage your links →</a> : <><a href="#login">Sign in</a> to save your links and see their clicks.</>}
          </p>

          <section className="steps" aria-label="How it works">
            <div><b>1</b><h3>Paste</h3><p>Drop in any long web address.</p></div>
            <div><b>2</b><h3>Personalise</h3><p>Add an alias or an expiry date if you like.</p></div>
            <div><b>3</b><h3>Share</h3><p>Copy your short link. Sign in to track its clicks.</p></div>
          </section>
        </main>

        <footer>Linksy · A college project</footer>
      </>
  )
}