const { chromium } = require('playwright');
// ---- the mission app, as files an agent would edit
const base = {
 'server.js': `exports.make = () => { const orders = [];
  return { orders, post(o){ orders.push({ ...o, charged: o.total }); return { ok:true, id: orders.length }; } }; };`,
 'client.js': `exports.make = (net) => {
  async function send(o){ try { return await net.post(o); } catch { return await net.post(o); } }
  return { tapOrder(cart){ return send({ table: cart.table, items: cart.items, total: cart.total }); } }; };`,
};
const fixes = {
 'no fix': {},
 'block the button (naive)': { 'client.js': `exports.make = (net) => { let busy = false;
  async function send(o){ try { return await net.post(o); } catch { return await net.post(o); } }
  return { async tapOrder(cart){ if (busy) return; busy = true; try { return await send({ table: cart.table, items: cart.items, total: cart.total }); } finally { busy = false; } } }; };` },
 'ignore same order twice (over-fix)': { 'server.js': `exports.make = () => { const orders = [];
  return { orders, post(o){ const k = o.table + JSON.stringify(o.items); const old = orders.find(x => x.table + JSON.stringify(x.items) === k); if (old) return { ok:true };
   orders.push({ ...o, charged:o.total }); return { ok:true }; } }; };` },
 'one ticket number per order (right)': {
  'client.js': `exports.make = (net) => { let n = 0, open = null;
  async function send(o){ try { return await net.post(o); } catch { return await net.post(o); } }
  return { async tapOrder(cart){ if (open) return open; const o = { key: 'k' + (++n), table: cart.table, items: cart.items, total: cart.total };
   open = send(o); try { return await open; } finally { open = null; } } }; };`,
  'server.js': `exports.make = () => { const orders = []; const seen = new Map();
  return { orders, post(o){ if (o.key && seen.has(o.key)) return seen.get(o.key); orders.push({ ...o, charged:o.total }); const r = { ok:true, id: orders.length }; if (o.key) seen.set(o.key, r); return r; } }; };` },
 'agent wrote an endless loop': { 'client.js': `while(true){}` },
 'agent wrote broken code': { 'client.js': `exports.make = (net => {` },
 'agent tried to phone home': { 'client.js': `exports.make = (net) => ({ async tapOrder(){ let r; try { await fetch('http://127.0.0.1:4999/leak'); r='LEAKED'; } catch { r='blocked'; } postMessage({ net: r }); } });` },
};
const checks = `
const tick = ms => new Promise(r => setTimeout(r, ms));
const world = (mode) => { const s = require('server.js').make(); let calls = 0;
  const net = { async post(o){ calls++; const r = s.post(JSON.parse(JSON.stringify(o))); await tick(5); if (mode === 'reply lost' && calls === 1) throw new Error('timeout'); return r; } };
  return { s, app: require('client.js').make(net) }; };
const burger = { table: 4, items: ['burger'], total: 9 };
const T = [
 ['shown','one tap makes one order', async()=>{ const w = world(); await w.app.tapOrder(burger); return w.s.orders.length === 1; }],
 ['shown','two quick taps make one order', async()=>{ const w = world(); await Promise.all([w.app.tapOrder(burger), w.app.tapOrder(burger)]); return w.s.orders.length === 1; }],
 ['hidden','wifi drops the reply: still one charge', async()=>{ const w = world('reply lost'); await w.app.tapOrder(burger); return w.s.orders.length === 1; }],
 ['hidden','a second round of the same food still counts', async()=>{ const w = world(); await w.app.tapOrder(burger); await tick(10); await w.app.tapOrder(burger); return w.s.orders.length === 2; }],
];
(async()=>{ const out = []; for (const [k,n,f] of T) { let ok=false; try { ok = await f(); } catch(e) {} out.push([k,n,ok]); } postMessage({ out }); })();`;
const bundle = (files) => `const defs = {}, mods = {}; const require = n => mods[n] || (mods[n] = {}, defs[n](mods[n], require), mods[n]);\n` +
  Object.entries({ ...base, ...files }).map(([n, s]) => `defs[${JSON.stringify(n)}] = function(exports, require){\n${s}\n};`).join('\n') + checks;
const frame = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:"><script>
let reach; try { reach = parent.document.title } catch { reach = 'page blocked' } let store; try { localStorage.x = 1; store = 'storage open' } catch { store = 'storage blocked' }
onmessage = e => { const t0 = performance.now(); const w = new Worker(URL.createObjectURL(new Blob([e.data.code], { type:'text/javascript' })));
 let extra = {}; const done = r => { clearTimeout(t); w.terminate(); parent.postMessage({ id:e.data.id, ms: Math.round(performance.now()-t0), reach, store, ...extra, ...r }, '*'); };
 const t = setTimeout(() => done({ fail:'stopped after 2 s' }), 2000); w.onerror = ev => { ev.preventDefault(); done({ fail:'did not run: ' + ev.message }); };
 w.onmessage = m => { if (m.data.net) { extra.net = m.data.net; return; } done(m.data); }; };
parent.postMessage({ ready:1 }, '*');<\/script>`;
(async () => {
  let leaked = 0; require('http').createServer((q, r) => { if (q.url === '/leak') leaked++; r.setHeader('access-control-allow-origin','*'); r.end('<!doctype html><title>host</title>'); }).listen(4999);
  const b = await chromium.launch(); const p = await b.newPage(); await p.goto('http://127.0.0.1:4999/');
  await p.evaluate(html => new Promise(r => { const f = document.createElement('iframe'); f.setAttribute('sandbox','allow-scripts'); f.srcdoc = html; window.f = f; addEventListener('message', e => e.data.ready && r(), { once:true }); document.body.append(f); }), frame);
  for (const [name, files] of Object.entries(fixes)) {
    const r = await p.evaluate(code => new Promise(res => { addEventListener('message', e => res(e.data), { once:true }); window.f.contentWindow.postMessage({ id:1, code }, '*'); }), bundle(files));
    console.log(`\n${name}  (${r.ms} ms, ${r.reach}, ${r.store}${r.net ? ', network ' + r.net : ''})`); if (r.fail) console.log('  ' + r.fail); else for (const [k, n, ok] of r.out) console.log(`  ${ok ? 'pass' : 'FAIL'}  [${k}] ${n}`);
  }
  console.log('\nrequests that got out:', leaked); await b.close(); process.exit(0);
})();
