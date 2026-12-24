import { useState } from 'react'
import { NewPassword } from './Account'
import MyLinks from './MyLinks'

export default function Dashboard({ user, name, copy, copied }) {
  const [saved, setSaved] = useState(0)

  return (
    <main className="dashboard">
      <div className="profile-head">
        <span className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <div>
          <h1>{name}’s dashboard</h1>
          <p>{user.email}</p>
        </div>
        <a href="#" className="new-link">+ New link</a>
      </div>

      <MyLinks key={user.id} copy={copy} copied={copied} />

      <section aria-label="Account settings">
        <NewPassword key={saved} done={() => setSaved(n => n + 1)} />
        {saved > 0 && <p className="empty" role="status">Password saved.</p>}
      </section>
    </main>
  )
}
