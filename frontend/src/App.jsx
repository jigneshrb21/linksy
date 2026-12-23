import { useEffect, useState } from 'react'
import { shortenUrl } from './services/api'
import { getClient } from './auth'
import Account from './Account'
import MyLinks from './MyLinks'
import './App.css'


export default function App() {
  const [form, setForm] = useState({ url: '', alias: '', expiry: '' })
  const [user, setUser] = useState(null)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    let subscription
    getClient().then(client => {
      subscription = client?.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null)).data.subscription
    })
    return () => subscription?.unsubscribe()
  }, [])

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
      setVersion(v => v + 1)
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

  return (
      <>
        <header className="hero">
          <nav><a href="/" className="brand">linksy</a>{user
          ? <a href="/" onClick={async e => { e.preventDefault(); (await getClient()).auth.signOut() }}>Sign out</a>
          : <a href="#account">Sign in</a>}</nav>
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

        {user ? <MyLinks key={`${user.id}-${version}`} copy={copy} copied={copied} /> : <Account />}
        </main>
      </>
  )
}