// back.check.mjs (L-CC-057, 16 Dec 2026). Back closes a sheet first, then goes to the page before, and never throws anybody out of the app.
//   node back.check.mjs [index.html]     exit 0 = PASS, 1 = FAIL. Real page, pretend Supabase, phone and desk.
import fs from 'node:fs';
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const html = fs.readFileSync(process.argv[2] || new URL('./index.html', import.meta.url).pathname, 'utf8');
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
let n = 0, fails = 0; const ok = (what, want, saw) => { n++; if (want !== saw) fails++; console.log((want === saw ? 'PASS  ' : 'FAIL  ') + what + '   [saw ' + saw + ']'); };
const b = await chromium.launch();
for (const [v, opt] of [['phone', { viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true }], ['desk', { viewport: { width: 1440, height: 900 } }]]) {
  const c = await b.newContext({ serviceWorkers: 'block', ...opt });
  await c.route('**/*', r => { const u = new URL(r.request().url()), js = x => r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(x) });
    if (u.host === 'cc.test') return r.fulfill({ contentType: 'text/html', body: u.pathname === '/' ? html : '<h1>the page before</h1>' });
    return !/supabase/.test(u.host) ? r.abort() : js(/token/.test(u.pathname) ? { access_token: 't', refresh_token: 'r', expires_in: 3600 } : []); });
  await c.addInitScript(() => { localStorage.setItem('bb_cc_role', 'th'); localStorage.setItem('bb_cc_rt', 'r'); });
  const p = await c.newPage(); await p.goto('https://cc.test/before');
  const open = async () => { await p.goto('https://cc.test/'); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelectorAll('#bba3-checkin').forEach(e => e.remove())); };
  const at = () => p.evaluate(() => document.querySelector('#app') ? CURRENT_PAGE + ([...document.querySelectorAll('.modal-overlay')].some(e => getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.1) ? ' with a sheet' : '') : 'left the app').catch(() => 'left the app');
  const go = async x => { await p.keyboard.press('Shift'); await p.evaluate(x => showPage(x), x); await p.waitForTimeout(500); };
  const back = async () => { await p.goBack({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700); return at(); };
  await open(); const home = await at(); await go('clients'); await go('finance');
  ok(`${v}: Back once from Money goes to Clients`, 'clients', await back()); ok(`${v}: Back twice goes Home`, home, await back());
  await open(); await go('missions'); await p.evaluate(() => [...document.querySelectorAll('button')].find(x => /Add Mission/.test(x.innerText) && x.offsetParent).click()); await p.waitForTimeout(600);
  ok(`${v}: the sheet is open`, 'missions with a sheet', await at()); ok(`${v}: Back closes the sheet and stays on the page`, 'missions', await back()); ok(`${v}: Back again goes Home`, home, await back());
  await c.close();
}
await b.close(); console.log(`\nback.check: ${fails ? 'FAIL (' + fails + ' of ' + n + ')' : 'PASS (' + n + ')'}`); process.exit(fails ? 1 : 0);
