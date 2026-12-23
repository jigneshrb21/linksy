import { createClient } from '@supabase/supabase-js'

const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
let client

// The backend supplies the public Supabase settings, so one build works on any host.
export function getClient() {
  client ??= fetch(`${base}/api/config`)
    .then(r => (r.ok ? r.json() : {}))
    .then(c => (c.supabaseUrl && c.supabaseKey ? createClient(c.supabaseUrl, c.supabaseKey) : null))
    .catch(() => { client = undefined; return null })
  return client
}
