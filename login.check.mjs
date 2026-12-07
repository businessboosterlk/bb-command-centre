// LOGIN SCREEN CHECK (L-CC-051, 052, 053). Written 7 Dec 2026 after Thulaib photographed the sign-in
// screen with the TH disc 14px left of his name and the Demo card a different size from the other two.
// Walks the screen the way a person does: the mouse CROSSES the cards on its way to one of them.
// Reads only. Every request to Supabase is refused, so nothing reaches the live database.
//   node login.check.mjs [path/to/index.html]      exit 0 = PASS, 1 = FAIL
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(process.argv[2] || path.join(here, 'index.html'));
const shot = process.argv[3] || '';
let fails = 0, n = 0;
const ok = (cond, what, saw) => { n++; if (!cond) fails++; console.log((cond ? 'PASS  ' : 'FAIL  ') + what + (saw !== undefined ? '   [saw ' + saw + ']' : '')); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 976 } });
const open = async () => { const p = await ctx.newPage(); await p.route(/supabase\.co|railway|vercel/, r => r.abort()); await p.goto('file://' + file); await p.waitForTimeout(1500); return p; };
const measure = p => p.evaluate(() => ['th', 'sh', 'demo'].map(k => {
  const c = document.getElementById('card-' + k), q = e => e.getBoundingClientRect(), cx = e => q(e).left + q(e).width / 2;
  return { k, opacity: +getComputedStyle(c).opacity, inlineOpacity: c.style.opacity, ty: new DOMMatrix(getComputedStyle(c).transform).m42,
    avW: +q(c.querySelector('.login-av')).width.toFixed(2), avTop: +(q(c.querySelector('.login-av')).top - q(c).top).toFixed(2),
    avOff: +(cx(c.querySelector('.login-av')) - cx(c)).toFixed(2), nameOff: +(cx(c.querySelector('.login-person-name')) - cx(c)).toFixed(2),
    enterOff: +(cx(c.querySelector('.login-enter')) - cx(c)).toFixed(2), enterTop: +(q(c.querySelector('.login-enter')).top - q(c).top).toFixed(2) };
}));
const aligned = (rows, when) => {
  ok(rows.every(r => Math.abs(r.avOff) <= 0.5), when + ': every disc sits on its card centre line', rows.map(r => r.k + ' ' + r.avOff).join(', '));
  ok(rows.every(r => Math.abs(r.enterOff) <= 0.5), when + ': every enter row sits on its card centre line', rows.map(r => r.k + ' ' + r.enterOff).join(', '));
  ok(rows.every(r => Math.abs(r.nameOff) <= 0.5), when + ': every name sits on its card centre line', rows.map(r => r.k + ' ' + r.nameOff).join(', '));
  ok(new Set(rows.map(r => r.avW)).size === 1, when + ': the three discs are one size', rows.map(r => r.avW).join(', '));
  ok(new Set(rows.map(r => r.avTop)).size === 1 && new Set(rows.map(r => r.enterTop)).size === 1, when + ': discs and enter rows line up across the three cards', rows.map(r => r.avTop + '/' + r.enterTop).join(', '));
};

// 1 at rest
let p = await open();
aligned(await measure(p), 'at rest');

// 2 the door people walk through: cross Demo and Shiara, choose Thulaib, go down to the password box
const mid = async k => { const q = await p.locator('#card-' + k).boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
for (const k of ['demo', 'sh', 'th']) { const [x, y] = await mid(k); await p.mouse.move(x, y, { steps: 8 }); await p.waitForTimeout(200); }
await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(200);
const pw = await p.locator('#pw-input').boundingBox();
await p.mouse.move(pw.x + 40, pw.y + pw.height / 2, { steps: 10 }); await p.waitForTimeout(900);
let m = await measure(p);
aligned(m, 'Thulaib chosen after the mouse crossed all three');
ok(m[0].opacity === 1 && m[1].opacity === 0.4 && m[2].opacity === 0.4, 'the two cards not chosen dim to 0.4', m.map(r => r.opacity).join(', '));
ok(m.every(r => r.inlineOpacity === ''), 'no card carries an opacity written by the script', m.map(r => '"' + r.inlineOpacity + '"').join(', '));
ok(m[0].ty === -3, 'the chosen card lifts 3px', m[0].ty);
if (shot) await p.screenshot({ path: shot });

// 3 choose with no mouse over the cards at all (keyboard)
const p2 = await open();
const tab = await p2.evaluate(() => [...document.querySelectorAll('.login-card')].map(c => c.tabIndex + '/' + c.getAttribute('role')).join(', '));
ok(tab === '0/button, 0/button, 0/button', 'a keyboard can reach all three cards', tab);
await p2.focus('#card-sh'); await p2.keyboard.press('Enter'); await p2.waitForTimeout(600);
m = await measure(p2);
ok(await p2.evaluate(() => document.getElementById('card-sh').classList.contains('selected-sh') && getComputedStyle(document.getElementById('pw-area')).display === 'flex'), 'Enter on the Shiara card chooses it and opens the password box');
ok(m[0].opacity === 0.4 && m[1].opacity === 1 && m[2].opacity === 0.4, 'keyboard choice dims the other two', m.map(r => r.opacity).join(', '));

// 4 a field Chrome filled keeps the page's colours
const af = await p2.evaluate(() => { const o = []; for (const s of document.styleSheets) { try { for (const r of s.cssRules) if (r.selectorText && /#pw-input:-webkit-autofill/.test(r.selectorText)) o.push(r.style.getPropertyValue('-webkit-text-fill-color') + '|' + r.style.boxShadow); } catch (e) {} } return o.join(' ; '); });
ok(/var\(--text\)\|.*inset/.test(af), 'the password box has a rule for a field Chrome filled', af || 'no rule');

// 5 nobody signed in: wait past the check-in timer, nothing may open over the sign-in screen
const p3 = await open();
await p3.evaluate(() => selectCard('th')); await p3.waitForTimeout(7000);
const s = await p3.evaluate(() => { const e = document.getElementById('bba3-checkin'); const btn = document.getElementById('pw-btn').getBoundingClientRect(); const top = document.elementFromPoint(btn.left + btn.width / 2, btn.top + btn.height / 2); return { role: document.body.getAttribute('data-role'), popup: !!(e && e.classList.contains('show')), top: top ? (top.id || top.className) : null }; });
ok(s.role === null && !s.popup, 'signed out for 8 seconds: no check-in pop-up over the sign-in screen', 'role ' + s.role + ', pop-up open ' + s.popup);
ok(s.top === 'pw-btn', 'the arrow button is the thing under the pointer, nothing covers it', s.top);

await b.close();
console.log('\n' + (fails ? 'FAIL' : 'PASS') + '  ' + (n - fails) + ' of ' + n + ' checks  ' + path.basename(path.dirname(file)) + '/' + path.basename(file));
process.exit(fails ? 1 : 0);
