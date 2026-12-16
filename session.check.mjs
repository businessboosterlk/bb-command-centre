// session.check.mjs (L-CC-054, 15 Dec 2026). Opens the real page against a pretend Supabase whose renewal tickets work ONCE, like the real one.
//   node session.check.mjs [path/to/index.html]     exit 0 = PASS, 1 = FAIL
// Every older check handed back the same ticket for ever, so none of them could see the 14 and 15 December fault.
import fs from 'node:fs';
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const file = process.argv[2] || new URL('./index.html', import.meta.url).pathname;
const html = fs.readFileSync(file, 'utf8');
let n = 0, fails = 0;
const ok = (c, what, saw) => { n++; if (!c) fails++; console.log((c ? 'PASS  ' : 'FAIL  ') + what + '   [saw ' + saw + ']'); };
const b = await chromium.launch();
const KEY = html.match(/const SB_KEY='([^']+)'/)[1];
async function world(seedRole) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  const S = { live: 'rt-0', n: 0, token: null, net: true, renew: 0, refused: 0, anon: 0, reads: 0, writes: 0, refusedReads: 0, errs: [] };
  const json = (r, st, body) => r.fulfill({ status: st, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
  await ctx.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url());
    if (u.host === 'cc.test') return u.pathname === '/' ? r.fulfill({ status: 200, contentType: 'text/html', body: html }) : r.fulfill({ status: 404, body: '' });
    if (!/supabase\.co$/.test(u.host)) return r.abort();
    if (q.method() === 'OPTIONS') return json(r, 200, {});
    if (u.pathname === '/auth/v1/token') {
      if (!S.net) return r.abort();
      const body = JSON.parse(q.postData() || '{}'), grant = () => { S.n++; S.live = 'rt-' + S.n; S.token = 'tok-' + S.n; (S.good ||= new Set()).add(S.token); return json(r, 200, { access_token: S.token, refresh_token: S.live, expires_in: 3600 }); };
      if (u.searchParams.get('grant_type') === 'password') return body.password === 'right' ? grant() : json(r, 400, { error_code: 'invalid_credentials' });
      S.renew++; await new Promise(z => setTimeout(z, 60));
      if (body.refresh_token !== S.live) { S.refused++; return json(r, 400, { error_code: 'refresh_token_already_used' }); }
      return grant();
    }
    if (q.method() !== 'GET' && q.method() !== 'HEAD') { S.writes++; return json(r, 200, []); }
    S.reads++; const t = (q.headers()['authorization'] || '').slice(7);
    if (t === KEY) { S.anon++; (S.anonPaths ||= new Set()).add(u.pathname.slice(9)); }
    if (t !== KEY && !S.good?.has(t)) { S.refusedReads++; return json(r, 401, { message: 'JWT' }); }
    return json(r, 200, []);
  });
  if (seedRole) await ctx.addInitScript(x => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('bb_cc_role', x); localStorage.setItem('bb_cc_rt', 'rt-0'); } }, seedRole);
  const tab = async () => { const p = await ctx.newPage(); p.on('pageerror', e => S.errs.push(e.message)); await p.goto('https://cc.test/', { waitUntil: 'load' }); await p.waitForTimeout(3500); return p; };
  return { ctx, S, tab };
}
const clearPop = p => p.evaluate(() => document.querySelectorAll('#bba3-checkin').forEach(e => e.remove()));
const onLogin = p => p.evaluate(() => { const l = document.getElementById('login-screen'); return getComputedStyle(l).display !== 'none' && +getComputedStyle(l).opacity > 0.9; });
/* after a sign-out elsewhere reads WAIT for the password, so a burst must never be awaited without a limit: that hung this check once */
const burst = p => p.evaluate("AUTH_EXP=0; Object.keys(_sbCache).forEach(k=>delete _sbCache[k]); Promise.race([Promise.all(Array.from({length:12},(_,i)=>sb('clients','?select=id&x='+i))).then(()=>1), new Promise(r=>setTimeout(()=>r(0),2500))])");

{ const w = await world('th'), p = await w.tab(), p2 = await w.tab();
  ok(w.S.refused === 0, 'two tabs opened: no ticket is refused', w.S.refused + ' refused of ' + w.S.renew);
  const r0 = w.S.renew; await burst(p);
  ok(w.S.renew - r0 === 1, 'twelve reads waiting: one renewal, not twelve', w.S.renew - r0);
  await Promise.all([burst(p), burst(p2)]); await burst(p); await burst(p2);
  ok(w.S.refused === 0, 'two tabs renewing in turn and together: no ticket is refused', w.S.refused + ' refused of ' + w.S.renew);
  ok(!(await onLogin(p)) && !(await onLogin(p2)), 'two tabs: both are still signed in', [await onLogin(p), await onLogin(p2)].join());
  /* the internet drops */
  w.S.net = false; await burst(p).catch(() => {});
  ok(!(await onLogin(p)) && await p.evaluate(() => !!localStorage.getItem('bb_cc_rt')), 'internet drops during a renewal: the sign-in is kept', 'login ' + await onLogin(p));
  w.S.net = true;
  /* another BB app signs this person out everywhere */
  w.S.live = 'revoked'; w.S.refused = 0; w.S.anon = 0; await p.evaluate("typeof _bbRenewAfter!=='undefined' && (_bbRenewAfter=0)");
  await burst(p); await burst(p); await burst(p); await p.waitForTimeout(600);
  ok(w.S.refused <= 1, 'signed out elsewhere: the dead ticket is sent once, not for ever', w.S.refused);
  ok(await onLogin(p), 'signed out elsewhere: the sign-in screen opens and says why', (await p.evaluate(() => (document.getElementById('login-note') || {}).textContent || 'nothing on screen')).slice(0, 60));
  ok(w.S.anon === 0, 'signed out elsewhere: nothing is read as a stranger', w.S.anon + ' reads');
  if (await onLogin(p)) {
    await p.fill('#pw-input', 'wrong'); await p.click('#pw-btn'); await p.waitForTimeout(700);
    ok(await onLogin(p) && await p.isVisible('#pw-error'), 'a wrong password is refused and says so', await p.isVisible('#pw-error'));
    await p.fill('#pw-input', 'right'); await p.click('#pw-btn'); await p.waitForTimeout(2500);
    ok(!(await onLogin(p)) && w.S.token === await p.evaluate('AUTH_TOKEN'), 'the right password brings the page back', 'login ' + await onLogin(p));
  } else { ok(false, 'a wrong password is refused and says so', 'never asked'); ok(false, 'the right password brings the page back', 'never asked'); }
  ok(w.S.errs.length === 0, 'no script error through all of it', w.S.errs.slice(0, 2).join(' | ') || 0); await w.ctx.close(); }
{ const w = await world(null), p = await w.tab(); await p.waitForTimeout(3000);
  ok(w.S.reads === 0, 'nobody signed in: the page reads nothing', w.S.reads + ' reads');
  const pop = await p.evaluate(() => { const c = document.getElementById('card-th').getBoundingClientRect(), t = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2); return !!t && !!t.closest('#card-th'); });
  ok(pop, 'nobody signed in: nothing covers the sign-in cards', pop ? 'card is on top' : 'something covers it'); await clearPop(p);
  w.S.anon = 0; await p.click('#card-th'); await p.fill('#pw-input', 'right'); await p.click('#pw-btn'); await p.waitForTimeout(3500);
  ok(w.S.reads > 10 && !(await onLogin(p)), 'after the password the reads go out', w.S.reads + ' reads');
  console.log('      note: still read with the public key after sign-in: ' + [...(w.S.anonPaths || [])].join(', ')); await w.ctx.close(); }
{ const w = await world(null), p = await w.tab(); w.S.reads = 0; await clearPop(p); await p.click('#card-demo'); await p.waitForTimeout(5000);
  ok(!(await onLogin(p)), 'Demo opens with no password', 'login ' + await onLogin(p));
  ok(w.S.reads === 0, 'Demo never reads the real business', w.S.reads + ' reads: ' + [...(w.S.anonPaths || [])].slice(0, 12).join(', ')); await w.ctx.close(); }
{ const w = await world('th'); w.S.net = false; const p = await w.tab();
  ok(await p.evaluate(() => localStorage.getItem('bb_cc_role')) === 'th', 'opened with no internet: still remembers who is signed in', await p.evaluate(() => localStorage.getItem('bb_cc_role')));
  w.S.net = true; await p.waitForTimeout(11000); ok(!(await onLogin(p)), 'and opens by itself when the internet is back', 'login ' + await onLogin(p)); await w.ctx.close(); }
await b.close();
console.log(`\nsession.check: ${fails ? 'FAIL (' + fails + ' of ' + n + ')' : 'PASS (' + n + ')'}`); process.exit(fails ? 1 : 0);
