import { useState } from 'react'
import { getClient } from './auth'

export default function Account() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [message, setMessage] = useState('')

    async function submit(event) {
        event.preventDefault()
        const creating = event.nativeEvent.submitter?.value === 'signup'
        setMessage('Please wait…')
        const client = await getClient()
        if (!client) return setMessage('Sign-in is not available right now.')
        const credentials = { email, password }
        const { data, error } = creating
            ? await client.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin } })
            : await client.auth.signInWithPassword(credentials)
        if (error) return setMessage(error.message)
        setMessage(data.session ? '' : 'Check your email to confirm your account.')
    }

    async function forgot() {
        if (!email) return setMessage('Enter your email above first.')
        const client = await getClient()
        if (!client) return setMessage('Sign-in is not available right now.')
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        setMessage(error ? error.message : 'If that account exists, a reset link is on its way.')
    }

    return (
        <form id="account" className="account" onSubmit={submit}>
            <h2>Sign in to keep your links</h2>
            <p>Only you can see your list and click counts.</p>
            <button type="button" className="google" aria-label="Sign in with Google" onClick={async () => {
                const client = await getClient()
                if (!client) return setMessage('Sign-in is not available right now.')
                const { error } = await client.auth.signInWithOAuth({
                    provider: 'google',
                    options: { redirectTo: window.location.origin },
                })
                if (error) setMessage(error.message)
            }}>
                <img src="/google-button.png" alt="" width="180" height="40" />
            </button>
            <input type="email" required aria-label="Email" placeholder="Email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
            <input type="password" required minLength={8} aria-label="Password" placeholder="Password (8+ characters)" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
            <button value="signin">Sign in</button>
            <button value="signup">Create account</button>
            <button type="button" onClick={forgot}>Forgot password?</button>
            <p role="status">{message}</p>
        </form>
    )
}

export function NewPassword({ done }) {
    const [password, setPassword] = useState('')
    const [message, setMessage] = useState('')

    async function save(event) {
        event.preventDefault()
        const { error } = await (await getClient()).auth.updateUser({ password })
        if (error) return setMessage(error.message)
        done()
    }

    return (
        <form className="account" onSubmit={save}>
            <h2>Change password</h2>
            <input type="password" required minLength={8} aria-label="New password" placeholder="New password (8+ characters)" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
            <button>Save password</button>
            <p role="status">{message}</p>
        </form>
    )
}