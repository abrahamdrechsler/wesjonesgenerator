import { page } from './stats-page.mjs'

const path = '/wesjonesgenerator/stats'
const site = 'https://abedrechsler.com'
const cookie = '__Host-wja-stats'
const lifetime = 180 * 86400
const pageSize = 20

const hex = (bytes) => Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')

// Only the phone holds the random credential. Its public fingerprint is safe
// to show during pairing. The owner approves it out of band, via Wrangler.
export async function fingerprint(token) {
  const bytes = new TextEncoder().encode('wja-stats-v1/' + token)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return hex(new Uint8Array(digest, 0, 12)).toUpperCase()
}

export async function stats(request, env) {
  const url = new URL(request.url)
  const headers = new Headers({
    'Cache-Control': 'private, no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Type': 'text/html; charset=utf-8',
  })
  const send = (status, body = null) =>
    new Response(request.method === 'HEAD' ? null : body, { status, headers })
  if (![path, path + '/'].includes(url.pathname)) return send(404)
  if (!['GET', 'HEAD'].includes(request.method)) return send(405)
  if (!['abedrechsler.com', 'www.abedrechsler.com'].includes(url.hostname)) return send(404)
  if (url.origin !== site || url.pathname !== path) {
    headers.set('Location', site + path)
    return send(302)
  }
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)))
  headers.set(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'nonce-" +
      nonce +
      "'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  )
  const candidates = (request.headers.get('Cookie') ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.startsWith(cookie + '='))
  let token = candidates.length === 1 ? candidates[0].slice(cookie.length + 1) : ''
  const now = Math.floor(Date.now() / 1000)
  const age = now - Number(token.split('.')[0])
  const valid = /^\d{10}\.[a-f0-9]{64}$/.test(token) && age >= 0 && age < lifetime
  if (!valid) {
    token = now + '.' + hex(crypto.getRandomValues(new Uint8Array(32)))
    headers.set(
      'Set-Cookie',
      cookie + '=' + token + '; Max-Age=' + lifetime + '; Path=/; Secure; HttpOnly; SameSite=Lax',
    )
  }
  const id = await fingerprint(token)
  if (!valid || id !== env.WJA_STATS_DEVICE) return send(403, page(nonce, { id }))
  const n = Number(url.searchParams.get('page'))
  const offset = Number.isSafeInteger(n) && n > 0 && n < 1e8 ? (n - 1) * pageSize : 0
  const report = await env.WJA_CLICKS.getByName('new-form').report(offset, pageSize)
  return send(200, page(nonce, { report }))
}
