// This route has no read API. Reports are available in Cloudflare Data Studio.
export async function countNewForm(request, env) {
  const response = (status) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
  const { origin, hostname } = new URL(request.url)
  if (request.method !== 'POST') return response(405)
  const headers = request.headers
  if (
    !['abedrechsler.com', 'www.abedrechsler.com'].includes(hostname) ||
    headers.get('Origin') !== origin ||
    headers.get('X-WJA-Action') !== 'new-form' ||
    (headers.has('Sec-Fetch-Site') && headers.get('Sec-Fetch-Site') !== 'same-origin')
  )
    return response(403)

  // Use only the connecting address set by the Cloudflare edge.
  const address = headers.get('CF-Connecting-IP')
  if (!address) return response(400)
  await env.WJA_CLICKS.getByName('new-form').increment(address)
  return response(204)
}

export class ClickTable {
  constructor({ sql, kv }) {
    this.sql = sql
    sql.exec('CREATE TABLE IF NOT EXISTS new_form_clicks (visitor TEXT PRIMARY KEY, clicks INTEGER NOT NULL)')
    // Synchronous storage avoids two concurrent first clicks initializing different keys.
    let key = kv.get('visitor-key')
    if (!key) {
      key = crypto.getRandomValues(new Uint8Array(32))
      kv.put('visitor-key', key)
    }
    this.key = crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  }

  async increment(address) {
    const signature = await crypto.subtle.sign('HMAC', await this.key, new TextEncoder().encode(address))
    const visitor = Array.from(new Uint8Array(signature, 0, 16), (v) => v.toString(16).padStart(2, '0')).join(
      '',
    )
    this.sql.exec(
      'INSERT INTO new_form_clicks (visitor, clicks) VALUES (?, 1) ON CONFLICT(visitor) DO UPDATE SET clicks = clicks + 1',
      visitor,
    )
  }
}
