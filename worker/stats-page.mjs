const root = '/wesjonesgenerator/stats'
const fmt = (x) => x.toLocaleString('en-US')
const refresh =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 4v6h-6M3 20v-6h6M21 10a9 9 0 0 0-17-2M3 14a9 9 0 0 0 17 2"/></svg>'
const lock =
  '<svg width="14" height="16" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 8h14v10H2zM5 8V5a4 4 0 0 1 8 0v3M9 12v3"/></svg>'
const css = `
*{box-sizing:border-box}
body{margin:0;background:#f9f8f3;color:#181a17;font:15px/1.45 'Helvetica Neue',Arial,sans-serif;-webkit-text-size-adjust:100%}
main,header{width:min(960px,90%);margin:auto}
header,.row,nav{display:flex;justify-content:space-between;align-items:center;gap:10px}
header{padding:22px 0;border-bottom:1px solid #23241f}
header a{font-size:22px;font-weight:500;letter-spacing:-1.1px}
header b{font-weight:900}
a{color:inherit;text-decoration:none}
.kicker,small,code,time,td,th,.val{font:12px/1.4 ui-monospace,'SFMono-Regular',Consolas,monospace;font-variant-numeric:tabular-nums}
.kicker,small,th{letter-spacing:1.1px;text-transform:uppercase;font-weight:600}
.kicker,.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px}
.btn{font:600 14px/1 Arial,sans-serif;cursor:pointer;min-height:44px;padding:0 16px;border:1px solid #b3b4af;color:inherit;background:transparent}
.btn:hover{background:#e5e5dd}
.btn.primary{background:#191b18;color:white;border-color:#191b18}
.btn.primary:hover{background:#343935}
h1,h2,p{margin:0}
h1{font-size:clamp(31px,4.6vw,46px);letter-spacing:-.055em;line-height:1.06}
h2{font-size:23px;letter-spacing:-.045em;line-height:1.15}
p{color:#53554e}
.pair{display:grid;grid-template-columns:1fr 1fr;margin:9vh auto 6vh;align-items:stretch;border:1px solid #c7c8be;background:#fffef9}
.art{width:100%;height:100%;object-fit:contain;background:#e1f2fa}
.access{padding:clamp(24px,4vw,46px);align-self:center}
.access p{margin:16px 0 23px}
.access code{display:block;letter-spacing:.035em;font-size:clamp(15px,1.6vw,18px);font-weight:600;margin:6px 0 15px;user-select:all;-webkit-user-select:all}
.access small{display:block;border-top:1px solid #cfcec5;padding-top:18px;color:#50534e}
.actions{display:flex;gap:8px}
.actions>*{flex:1;padding:0 6px}
#feedback{font-size:13px;min-height:20px;margin:10px 0 0}
.title{margin:32px 0 23px}
.title p{margin-top:7px;font-size:13px}
.metrics{display:grid;grid-template-columns:repeat(4,1fr);border-block:1px solid #292b24}
.metric{padding:22px 18px 20px;border-left:1px solid #c9cac0}
.metric:first-child{background:#ffda3d;border:0}
.metric small{display:block;font-size:11px;letter-spacing:.07em}
.metric strong{display:block;font-size:clamp(31px,4.8vw,48px);font-variant-numeric:tabular-nums;line-height:1.12;letter-spacing:-.055em;margin-top:7px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6%;margin:36px 0 0}
section p{margin:8px 0 22px;font-size:14px}
.bars{display:grid;gap:17px}
.bar{display:grid;grid-template-columns:56px 1fr minmax(35px,auto);gap:8px;align-items:center}
.bar span{background:#e2e7e4;height:19px}
.bar i{display:block;height:100%;background:#257392}
.val{text-align:right;font-size:14px}
.foot{font-size:13px;color:#62645d;margin:26px 0 36px;border-top:1px solid #c9cac0;padding-top:15px}
table{border-collapse:collapse;width:100%;margin:12px 0}
th,td{text-align:left;border-bottom:1px solid #d4d4cd;padding:10px 0}
th{font-size:11px;color:#62645d}
td{font-size:14px}
td:first-child{width:40px;color:#686a64}
th:last-child,td:last-child{text-align:right;font-weight:bold}
nav{justify-content:flex-end}
footer{padding:23px 0 42px;border-top:1px solid #b5b7af;margin-top:30px;font-size:13px}
footer a{text-decoration:underline;text-underline-offset:3px}
@media(max-width:740px){
header{padding:17px 0}
header a{font-size:20px}
.kicker{font-size:10px}
.pair,.grid{display:block}
.pair{margin:5vw auto;max-width:450px}
.art{display:block;height:clamp(128px,25vh,242px)}
.access{padding:22px 18px 12px}
.access code{font-size:clamp(12px,4vw,18px)}
.access p{font-size:14px}
.title{margin:24px 0 18px}
.title h1{font-size:clamp(25px,7.6vw,36px)}
.title .btn{padding:0 10px;font-size:13px}
.metrics{grid-template-columns:1fr 1fr}
.metric{padding:16px 12px}
.metric:nth-child(3){border-left:0}
.metric:nth-child(n+3){border-top:1px solid #c9cac0}
.metric strong{font-size:clamp(30px,8.4vw,40px)}
.metric small{font-size:10px}
.grid{margin-top:29px}
.foot{margin:22px 0 32px}
}
`

function pairing(id) {
  return `<div class="pair">
    <img class="art" src="/projects/wesjonesgenerator/lookout.webp" alt="Ridge lookout in blue and yellow">
    <div class="access">
      <h1>Private stats</h1>
      <p>Only the site owner can view these stats. To pair this browser, copy its ID into the WJA Generator chat in Codex.</p>
      <small>Device ID</small>
      <code id="device">${id.match(/.{6}/g).join(' ')}</code>
      <div class="actions"><button id="copy" class="btn primary">Copy ID</button><a class="btn" href="${root}">Check access</a></div>
      <p id="feedback" role="status"></p>
    </div>
  </div>`
}

function reportView(r) {
  const { ips, total, repeat, peak, few, some, many, most, rows, start, limit } = r
  const current = start / limit + 1
  const bands = [
    ['1', ips - repeat],
    ['2–4', few],
    ['5–9', some],
    ['10–24', many],
    ['25+', most],
  ]
  const metrics = [
    ['New form clicks', fmt(total)],
    ['Unique IPs', fmt(ips)],
    [
      'Clicks per IP',
      ips
        ? (total / ips).toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
        : '—',
    ],
    ['Most from one IP', ips ? fmt(peak) : '—'],
  ]
  return `<div class="title row"><div><h1>Generator stats</h1><p>All time · <time datetime="${new Date().toISOString()}">Updated just now</time></p></div>
  <a href="?page=${current}" class="btn">${refresh} Refresh</a></div>
  <div class="metrics">${metrics.map(([label, value]) => `<div class="metric"><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>
  <div class="grid"><section>
    <h2>Click distribution</h2>
    <p>${ips ? fmt(repeat) + ' of ' + fmt(ips) + ' IPs clicked more than once.' : 'No New form clicks recorded yet.'}</p>
    <div class="row" style="margin-bottom:12px"><small>Clicks</small><small>IPs</small></div><div class="bars">${bands.map(([label, value]) => `<div class="bar" aria-label="${label} clicks, ${value} IPs"><code>${label}</code><span><i style="width:${ips ? (100 * value) / ips : 0}%;min-width:${value ? 2 : 0}px"></i></span><b class="val">${fmt(value)}</b></div>`).join('')}</div>
    <div class="foot">Tracking began Dec 26, 2026 at 10:58 PM ET. Totals include two setup clicks. Only the New form button is counted. Shared or changing IPs can affect the visitor estimate.</div>
  </section>
  <section><h2>Clicks by address</h2>
    <p>Each code represents one IP. Raw addresses are never stored by the counter.</p>
    <table><thead><tr><th>#</th><th>IP code</th><th>Clicks</th></tr></thead>
    <tbody>${rows.map(({ code, clicks }, i) => `<tr><td>${fmt(start + i + 1)}</td><td>${code.toUpperCase()}</td><td>${fmt(clicks)}</td></tr>`).join('')}</tbody></table>
    ${ips > limit ? `<nav>${start ? `<a class="btn" href="?page=${current - 1}">Previous</a>` : ''}${start + limit < ips ? `<a class="btn" href="?page=${current + 1}">Next</a>` : ''}</nav>` : ''}
  </section></div>
  <footer><a href="/wesjonesgenerator">Open generator ↗</a></footer>`
}

export function page(nonce, { id, report }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#f9f8f3">
  <title>Private stats · WJA Generator</title>
  <link rel="icon" href="/wesjonesgenerator-assets/mark.svg">
  <style>${css}</style></head>
  <body><header><a href="/wesjonesgenerator"><b>WJA</b> Generator</a><span class="kicker">${lock} Private</span></header>
  <main>${id ? pairing(id) : reportView(report)}</main>
  <script nonce="${nonce}">
    const copy=document.querySelector('#copy')
    if(copy) copy.onclick=async()=>{
      const status=document.querySelector('#feedback')
      try {
        await navigator.clipboard.writeText(document.querySelector('#device').textContent.replaceAll(' ',''))
        status.textContent='Copied. Check access after approval.'
      } catch { status.textContent='Press and hold the ID to copy it.' }
    }
    const time=document.querySelector('time')
    if(time) time.textContent='Updated '+new Date(time.dateTime).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
    window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
  </script></body></html>`
}
