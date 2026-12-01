// Same-origin page proxy for the Auto tour.
// Browsers won't let the simulator scroll or read links in a page from another
// address. Loading that page through this endpoint serves it from the simulator's
// own origin, with a <base href> so its images, CSS, scripts and links still come
// from the real site. Only HTML pages go through here; everything else loads directly.
export const config = { runtime: 'edge' };

const HELPER = `<script>/* mobile-simulator helper */
addEventListener('message',function(e){var m=e.data;if(!m||!m.msim)return;
var s=document.scrollingElement||document.documentElement;
if(m.msim==='scrollTo')s.scrollTop=m.y;
e.source.postMessage({msim:'state',id:m.id,y:s.scrollTop,h:s.scrollHeight,vh:innerHeight,
links:m.msim==='ping'?Array.prototype.map.call(document.links,function(a){return a.href}):null},'*');});
<\/script>`;

const PRIVATE = /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:|\[?fe80:)/i;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function page(title, msg, status) {
  return new Response(
    `<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0;padding:24px;font:15px/1.5 system-ui,sans-serif;color:#333}h1{font-size:18px}</style><h1>${esc(title)}</h1><p>${msg}</p>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
  );
}

export default async function handler(req) {
  const q = new URL(req.url).searchParams;
  if (q.has('ping')) return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });

  // Only serve pages framed by (or fetched from) the simulator itself, never as a
  // top-level page: stops the endpoint being used to host other sites on this domain.
  const dest = req.headers.get('sec-fetch-dest');
  const site = req.headers.get('sec-fetch-site');
  if (dest === 'document' || (site && site !== 'same-origin')) {
    return page('Not available', 'This address only works inside the Mobile Web Simulator.', 403);
  }

  let target;
  try { target = new URL(q.get('url') || ''); } catch (e) { return page('Bad address', 'The page address is not valid.', 400); }
  if (!/^https?:$/.test(target.protocol) || PRIVATE.test(target.hostname)) {
    return page('Address not allowed', 'Only public http(s) sites can be loaded through the simulator proxy. For a local site, open the simulator from your dev server instead.', 400);
  }

  const ua = (q.get('ua') || req.headers.get('user-agent') || '').slice(0, 400);
  let res;
  try {
    res = await fetch(target.href, {
      redirect: 'follow',
      headers: { 'user-agent': ua, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': req.headers.get('accept-language') || 'en' },
    });
  } catch (e) {
    return page('Could not reach the site', esc(target.href) + ' did not respond.', 502);
  }

  const type = res.headers.get('content-type') || '';
  if (!/text\/html|application\/xhtml/i.test(type)) {
    // Not a page: send the browser straight to the real file.
    return Response.redirect(res.url || target.href, 302);
  }
  if (!res.ok) {
    return page(`The site answered ${res.status}`, `${esc(res.url || target.href)} returned ${res.status} ${esc(res.statusText)} to the simulator proxy. It may block automated or cloud traffic, or need a login.`, 200);
  }

  const finalUrl = res.url || target.href;
  let html = await res.text();
  // Drop meta CSPs (they'd block the helper) and inject <base> + helper as early as possible.
  html = html.replace(/<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi, '');
  const inject = `<base href="${esc(finalUrl)}">${HELPER}`;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + inject) : inject + html;

  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-msim-url': finalUrl },
  });
}
