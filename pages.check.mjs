// pages.check.mjs (L-CC-055, 15 Dec 2026). Opens every page as each person, presses every kind of button once, opens every sheet and presses
// what is inside it, then closes it. Real reads (the page's own public key), every write answered in the browser and never sent.
//   node pages.check.mjs [index.html] [--role th|sh|demo] [--view desk|phone] [--only page,page] [--quick]      exit 0 = PASS, 1 = FAIL
// --quick opens every page and presses nothing: the one to run before a deploy. Reads are kept in memory only, never on disk.
import fs from 'node:fs';
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const A = process.argv.slice(2), opt = k => { const i = A.indexOf('--' + k); return i < 0 ? null : (A[i + 1] || '').startsWith('--') || !A[i + 1] ? true : A[i + 1]; };
const file = A[0] && !A[0].startsWith('--') ? A[0] : new URL('./index.html', import.meta.url).pathname;
const html = fs.readFileSync(file, 'utf8'), root = new URL('.', import.meta.url).pathname;
const KEY = html.match(/const SB_KEY='([^']+)'/)[1];
const PAGES = [...new Set([...html.matchAll(/id="page-([a-z0-9]+)"/g)].map(m => m[1]))].filter(p => !opt('only') || opt('only').split(',').includes(p));
const roles = opt('role') ? [opt('role')] : ['th', 'sh', 'demo'], views = opt('view') ? [opt('view')] : ['desk', 'phone'];
const finds = new Map(); let pressed = 0, opened = 0; const locked = new Set(), did = {}, lost = [];
const find = (kind, what, where) => { const k = kind + ' | ' + what; if (!finds.has(k)) finds.set(k, { n: 0, where: new Set() }); const f = finds.get(k); f.n++; if (f.where.size < 4) f.where.add(where); };
const cache = new Map(); let people = null;
const clients = () => people ??= (async () => { const z = await fetch(html.match(/const SB_URL='([^']+)'/)[1] + '/rest/v1/graphic_projects?select=client_id,client_name&is_archived=eq.false&order=client_name.asc', { headers: { apikey: KEY, authorization: 'Bearer ' + KEY } }).then(r => r.json()); const m = new Map(z.filter(x => x.client_id && x.client_name).map(x => [x.client_id, x.client_name]));
  return [...m].map(([id, name], i) => ({ id, name, package: 'Standard', month: 'December', health: ['green', 'amber', 'red'][i % 3], industry: 'Test', contact: 'Test', start_date: '2026-01-01', renewal: '2027-01-01', notes: 'test', created_at: '2026-01-01T00:00:00Z', client_type: i % 5 ? 'retainer' : 'website', assigned_smm: 'NIRVANA', plan_ready: !!(i % 2), monthly_posts: 12, monthly_videos: 4, monthly_stories: 8, status: i % 9 ? 'active' : 'ended', ended_on: i % 9 ? null : '2026-11-30' })); })();
const money = async t => { const c = (await clients()).slice(0, 12), ym = i => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - i, 15)).toISOString().slice(0, 7);
  return [0, 1, 2, 3].flatMap(i => c.map((x, j) => t === 'invoices' ? { id: 990000 + i * 100 + j, client_id: x.id, client_name: x.name, amount: 50000, month: ym(i), due_date: ym(i) + '-14', status: (i + j) % 3 ? 'paid' : 'unpaid', notes: '', created_at: ym(i) + '-01T00:00:00Z', extras: j % 4 ? [{ desc: 'Extra', amt: 5000 }] : '[]', sent_at: j % 2 ? ym(i) + '-02T00:00:00Z' : null, paid_at: (i + j) % 3 ? ym(i) + '-10T00:00:00Z' : null, paid_method: null }
    : { id: 980000 + i * 100 + j, description: 'Check cost ' + j, amount: 9000, month: ym(i), category: ['Salaries', 'Software', 'Office', 'Other'][j % 4], notes: '', created_at: ym(i) + '-01T00:00:00Z', client_id: j % 2 ? x.id : null, client_name: j % 2 ? x.name : null, paid: !!(j % 2), paid_at: null })); };
if (!(await fetch('https://yyviiwnqgphyklcoijyd.supabase.co/rest/v1/pillars?select=id&limit=1', { headers: { apikey: KEY } }).catch(() => null))) { console.log('pages.check: NOT RUN, no internet'); process.exit(1); }
const b = await chromium.launch();

async function run(role, view) {
  const ctx = await b.newContext(view === 'phone' ? { viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' } : { viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const cut = new Map(); let at = 'start', flying = 0; const tag = () => `${role} ${view} ${at}`;
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  const js = (r, st, body, h = {}) => r.fulfill({ status: st, contentType: 'application/json', headers: { ...H, ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) }).catch(() => {});
  await ctx.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url()), m = q.method();
    if (u.host === 'cc.test') { if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
      const f = root + decodeURIComponent(u.pathname.slice(1)); if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f });
      find('missing file', u.pathname, tag()); return r.fulfill({ status: 404, body: '' }); }
    if (!/supabase\.co$/.test(u.host)) return r.abort();
    if (m === 'OPTIONS') return js(r, 200, '');
    if (u.pathname.startsWith('/auth/v1/token')) return js(r, 200, { access_token: 'tok', refresh_token: 'rt', expires_in: 3600 });
    if (u.pathname === '/rest/v1/rpc/bb_client_fees' && role !== 'demo') return js(r, 200, (await clients()).map(c => ({ id: c.id, mrr: 50000 })));
    if (!['GET', 'HEAD'].includes(m) || u.pathname.startsWith('/functions/')) return js(r, 200, '[]');
    if (role === 'demo') find('demo read the real database', u.pathname.slice(9), tag());
    const k = m + u.href + (q.headers().range || '') + (q.headers().prefer || '');
    if (!cache.has(k)) cache.set(k, (async () => { const h = { apikey: KEY, authorization: 'Bearer ' + KEY }; for (const x of ['range', 'prefer', 'accept']) if (q.headers()[x]) h[x] = q.headers()[x];
      for (let i = 0; ; i++) { try { const z = await fetch(u.href, { method: m, headers: h }); return { st: z.status, body: await z.text(), cr: z.headers.get('content-range') }; } catch (e) { if (i > 2) return { st: 0, body: String(e) }; await new Promise(s => setTimeout(s, 800)); } } })());
    if (role !== 'demo' && m === 'GET' && /^\/rest\/v1\/(invoices|costs)$/.test(u.pathname)) return js(r, 200, await money(u.pathname.slice(9)));      // owner only, so invented rows
    flying++; const z = await cache.get(k).finally(() => { flying--; }), path = u.pathname.slice(9) + u.search;
    if (z.st === 401 || z.st === 403) { locked.add(u.pathname.slice(9) + ' ' + (u.searchParams.get('select') || '*').slice(0, 200)); const c = u.pathname === '/rest/v1/clients' ? await clients() : [], id = (u.searchParams.get('id') || '').replace('eq.', ''); return js(r, 200, id ? c.filter(x => String(x.id) === id) : c, { 'content-range': '*/' + c.length }); }   // owner only: the stranger's key may not read it, a founder's may
    if (z.st >= 400 || z.st === 0) find('request refused ' + z.st, path.slice(0, 170) + '  ' + z.body.slice(0, 140), tag());
    else if (m === 'GET' && !/[?&](limit|offset)=/.test(u.search) && !q.headers().range && /^0-999\//.test(z.cr || '')) cut.set(u.pathname + ' ' + u.searchParams.get('select') + ' ' + u.searchParams.get('order'), [path.slice(0, 150), tag()]);
    else if (m === 'GET' && +u.searchParams.get('offset') >= 1000) for (const k of cut.keys()) if (k.startsWith(u.pathname + ' ' + u.searchParams.get('select') + ' ')) cut.delete(k);
    return js(r, z.st || 503, z.body, z.cr ? { 'content-range': z.cr } : {});
  });
  if (role !== 'demo') await ctx.addInitScript(x => { localStorage.setItem('bb_cc_role', x); localStorage.setItem('bb_cc_rt', 'rt'); }, role);
  const p = await ctx.newPage();
  p.on('pageerror', e => find('script error', e.message.slice(0, 160) + ' ' + ((e.stack || '').match(/at [^\n]*/) || [''])[0].slice(0, 80), tag()));
  p.on('dialog', d => d.accept('test').catch(() => {})); ctx.on('page', x => { if (x !== p) x.close().catch(() => {}); });
  const load = async () => { await p.goto('https://cc.test/', { waitUntil: 'load' }); if (role === 'demo') { await p.waitForTimeout(6000); await p.click('#card-demo'); } await calm(); await p.evaluate(() => document.querySelectorAll('#bba3-checkin').forEach(e => e.remove())); };
  const calm = async (max = 30000) => { const t = Date.now(); let q = Date.now(); await p.waitForTimeout(250); while (Date.now() - t < max) { if (flying > 0) q = Date.now(); if (Date.now() - q > 450) { if (Date.now() - t > 12000) console.log(`note  slow: ${tag()} took ${Math.round((Date.now() - t) / 1000)} s`); return; } await p.waitForTimeout(90); } find('still reading after ' + max / 1000 + ' seconds', at.split(' >')[0], tag()); };
  const bad = async () => { for (const t of await p.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let x; while (x = w.nextNode()) { const e = x.parentElement; if (!e || /SCRIPT|STYLE/.test(e.tagName) || !e.offsetParent) continue; const s = x.textContent.trim(); if (/\bundefined\b|\bNaN\b|\[object |Invalid Date|\$\{|^null$/.test(s)) out.push('broken words: ' + s.slice(0, 70)); if (/could not (load|read)|failed to load|^not read$/i.test(s) && s.length < 160) out.push('says it could not load: ' + s.slice(0, 100)); } return out; })) find('on screen', t, tag()); };
  const wide = async () => { if (view !== 'phone') return; const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 2) find('page slides sideways on a phone', at.split(' >')[0] + ' by ' + w + 'px', tag()); };
  const top = () => p.evaluate(() => { const ok = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05 && s.pointerEvents !== 'none' && r.width > innerWidth * .5 && r.height > innerHeight * .5 && r.top < innerHeight * .5 && r.left < innerWidth * .6; };
    const z = [...document.querySelectorAll('body *')].filter(e => /fixed/.test(getComputedStyle(e).position) && ok(e) && !e.closest('#app > .sidebar') && e.id !== 'app' && !e.querySelector('#app') && !/toast/i.test(e.id + e.className)); const t = z.pop(); return t ? (t.id || String(t.className).slice(0, 40) || t.tagName) : ''; });
  // every kind of control inside a box, one of each kind: rows in a list share an onclick, so the first one speaks for them all
  const list = sel => p.evaluate(sel => { const rt = document.getElementById(sel) || document.querySelector(sel); if (!rt) return []; const seen = {}, out = []; let i = 0;
    document.querySelectorAll('[data-pc]').forEach(e => e.removeAttribute('data-pc'));
    for (const e of rt.querySelectorAll('button,[onclick],[role=tab],[role=button],select,input[type=checkbox],a[href="#"],summary')) { const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 4 || r.height < 4 || s.visibility === 'hidden' || e.disabled || !e.offsetParent && s.position !== 'fixed') continue;
      const oc = (e.getAttribute('onclick') || '').replace(/'[^']*'|"[^"]*"|\d+/g, m => /^\d/.test(m) ? '#' : m.length > 24 ? "'~'" : m), txt = (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\d+/g, '#').slice(0, 30), attrs = [...e.attributes].filter(a => /^data-/.test(a.name)).map(a => a.name).join();
      const kind = oc ? oc.replace(/\('[^']*'/, "('*'").slice(0, 80) + (e.closest('[class*=tabs],[role=tablist],[class*=seg],[class*=filter]') ? txt : '') : e.tagName + '.' + String(e.className).split(' ')[0] + attrs + (e.closest('table,[class*=list],[class*=row],[class*=card]') ? '' : txt);
      if (seen[kind]) continue; seen[kind] = 1; e.setAttribute('data-pc', i); out.push({ i: i++, kind, txt: txt || kind.slice(0, 40), sel: e.tagName === 'SELECT' }); } return out; }, sel);
  const closeAll = async () => { for (let i = 0; i < 4; i++) { if (!(await top())) return true; await p.keyboard.press('Escape'); await p.waitForTimeout(260); if (!(await top())) return true;
      await p.evaluate(id => { const t = document.getElementById(id) || document.querySelector('.' + CSS.escape(id.split(' ')[0])); const c = t && [...t.querySelectorAll('button,[onclick],.modal-close')].find(e => /close|cancel|^\s*[×✕]\s*$/i.test((e.getAttribute('aria-label') || '') + ' ' + e.className + ' ' + e.innerText + ' ' + (e.getAttribute('onclick') || ''))); if (c) c.click(); }, await top()); await p.waitForTimeout(350); } return !(await top()); };
  const press = async c => { const l = p.locator(`[data-pc="${c.i}"]`).first(); if (!(await l.count())) return false;
    if (c.sel) { const n = await l.evaluate(e => e.options.length); if (n > 1) await l.selectOption({ index: 1 }, { timeout: 1500 }).catch(() => {}); }
    else { await l.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })).catch(() => {}); await p.waitForTimeout(80); const hit = await l.evaluate(e => { const r = e.getBoundingClientRect(); if (!e.isConnected || !r.width) return 'gone'; const t = document.elementFromPoint(Math.min(Math.max(r.x + r.width / 2, 1), innerWidth - 1), Math.min(Math.max(r.y + r.height / 2, 1), innerHeight - 1)); return t && t.closest('#finance-demo-overlay') ? 'demo cover' : !t ? 'off screen' : e.contains(t) || t.contains(e) ? '' : 'under ' + (t.id || (typeof t.className === 'string' && t.className) || t.tagName + ' "' + (t.innerText || '').trim().slice(0, 40) + '"'); }).catch(() => 'gone');
      if (hit === 'gone') return false; if (hit === 'demo cover') return true;                                  // Demo covers the money page on purpose
      if (hit) { find('cannot be pressed', c.txt + ' is ' + String(hit).slice(0, 50), tag()); await l.evaluate(e => e.click()).catch(() => {}); } else await l.click({ timeout: 2500 }).catch(e => find('cannot be pressed', c.txt + ' ' + e.message.split('\n')[0].slice(0, 70), tag())); }
    pressed++; (did[view + ' ' + at.split(' >')[0]] ??= []).push(at.split(' > ').slice(1).join(' > ').replace(/\n/g, ' ').slice(0, 70)); await calm(); return true; };
  const safe = c => !/signOut|location\.reload/.test(c.kind) && !/^sign out/i.test(c.txt);
  const doneIn = new Set(), doneHere = new Set();
  await load();
  for (const pg of PAGES) {
    at = pg; const go = async () => { await p.evaluate(x => showPage(x), pg); await calm(); };
    await p.evaluate(x => showPage(x), pg); await calm(); opened++;
    if (!(await p.evaluate(x => { const e = document.getElementById('page-' + x); return e && e.innerText.trim().length > 20; }, pg))) find('page is empty', pg, tag());
    if (await p.evaluate(x => [...document.querySelectorAll('#page-' + x + ' *')].some(e => e.offsetParent && !e.children.length && /^(loading|reading)\b.{0,40}$/i.test(e.textContent.trim())), pg)) { await p.waitForTimeout(5000); for (const t of await p.evaluate(x => [...document.querySelectorAll('#page-' + x + ' *')].filter(e => e.offsetParent && !e.children.length && /^(loading|reading)\b.{0,40}$/i.test(e.textContent.trim())).map(e => e.textContent.trim().slice(0, 50)), pg)) find('stuck on loading', pg + ': ' + t, tag()); }
    await bad(); await wide(); if (opt('quick')) continue;
    const t0 = await top(); if (t0) find('something covers the page when it opens', t0, tag()); await closeAll();
    const ctl = (await list('page-' + pg)).filter(safe).filter(c => { if (!/^showPage/.test(c.kind)) return true; if (doneHere.has(c.kind)) return false; doneHere.add(c.kind); return true; });
    const t1 = Date.now();
    for (const c of ctl) {
      at = pg + ' > ' + c.txt; if (!(await p.evaluate(x => CURRENT_PAGE === x, pg).catch(() => false))) await go();
      const again = (await list('page-' + pg)).find(x => x.kind === c.kind); if (!again) { await load(); await go(); } const c2 = again || (await list('page-' + pg)).find(x => x.kind === c.kind); if (!c2) { lost.push(tag()); continue; }
      await press(c2); await bad(); await wide();
      const t = await top(); if (!t) continue;
      at += ' > sheet ' + t; const inner = (await list(t).catch(() => [])).filter(safe).filter(d => { const k = t + d.kind; if (doneIn.has(k)) return false; doneIn.add(k); return true; });
      for (const d of inner.slice(0, 40)) { const keep = at; at += ' > ' + d.txt; if (!(await top())) { if (!(await p.evaluate(x => CURRENT_PAGE === x, pg).catch(() => false))) await go(); const z = (await list('page-' + pg)).find(x => x.kind === c.kind); if (z) await press(z); if (!(await top())) { at = keep; break; } } const e = (await list(t).catch(() => [])).find(x => x.kind === d.kind); if (e) { await press(e); await bad(); } at = keep; }
      if (!(await closeAll())) { find('sheet will not close', await top(), tag()); await load(); await go(); }
    }
    if (opt('list')) console.log(`done  ${role} ${view} ${pg}: ${ctl.length} controls, ${(did[view + ' ' + pg] || []).length} presses, ${Math.round((Date.now() - t1) / 1000)} s`);
  }
  await p.waitForTimeout(3000); for (const [what, where] of cut.values()) find('list cut at 1,000 rows', what, where);
  await ctx.close();
}
for (const r of roles) await Promise.all(views.map(v => run(r, v).catch(e => find('the check itself stopped', e.message.split('\n')[0], r + ' ' + v))));
await b.close();
const R = [...finds.entries()].sort(); for (const [k, f] of R) console.log(`FAIL  ${k}   x${f.n}   [${[...f.where].join(' ; ')}]`);
if (opt('list')) { for (const k in did) console.log('pressed  ' + k + ' (' + did[k].length + '): ' + did[k].join(' | ')); console.log('seen but never pressed: ' + lost.join(' ; ').replace(/\n/g, ' ')); console.log('locked to the public key: ' + [...locked].join('\n   ')); }
console.log(`\npages.check: ${R.length ? 'FAIL (' + R.length + ' kinds)' : 'PASS'}   ${opened} page openings, ${pressed} presses`); process.exit(R.length ? 1 : 0);
