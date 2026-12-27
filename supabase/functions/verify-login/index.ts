// LTP Planner — Unique ID login verifier.
// Verifies email + unique_id against user_preferences.unique_id_hash (service role),
// then returns a single-use magic-link token_hash the client redeems via verifyOtp.
// Deploy: supabase functions deploy verify-login

import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

async function sha256hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const { email, unique_id } = await req.json()
    if (typeof email !== 'string' || typeof unique_id !== 'string' || !email.includes('@') || !unique_id.trim()) {
      return json({ error: 'Invalid request' }, 400)
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // Find the auth user by email (admin API has no email filter — page through).
    const target = email.trim().toLowerCase()
    let user: { id: string; email?: string } | null = null
    for (let page = 1; page <= 20 && !user; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
      if (error) throw error
      user = data.users.find((u) => u.email?.toLowerCase() === target) ?? null
      if (data.users.length < 1000) break
    }
    if (!user) return json({ error: 'Invalid email or Unique ID' }, 401)

    const { data: prefs } = await admin
      .from('user_preferences')
      .select('unique_id_hash')
      .eq('user_id', user.id)
      .maybeSingle()

    const hash = await sha256hex(unique_id.trim().toUpperCase())
    if (!prefs?.unique_id_hash || prefs.unique_id_hash !== hash) {
      return json({ error: 'Invalid email or Unique ID' }, 401)
    }

    // Mint a single-use magic-link token; the client redeems it via verifyOtp.
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: user.email!,
    })
    if (linkErr) throw linkErr

    return json({ token_hash: link.properties.hashed_token })
  } catch (err) {
    console.error('verify-login error', err)
    return json({ error: 'Verification failed' }, 500)
  }
})
