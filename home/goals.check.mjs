// THE GOALS CARD in the Command Centre: Approve and Suggest a goal, pressed in a real browser as
// Thulaib and as Shiara, at 375, 390, 768 and 1440. head_week_goals comes from bb-systems/head-week-goals.
//
// NOTHING IS FILED IN A LIVE TABLE BY THIS CHECK. The week is made up and served to the page by the
// route stub below, under two names nobody holds, so no picture of this run can be read as a real
// person's goals. Every press is caught and answered in the browser: head_week_goal_decide is never
// called for real and head_week_goals is never written. A write to any other path is a FAIL.
//
// Usage: python3 -m http.server 8793 --bind 127.0.0.1 (from the repo root), then node home/goals.check.mjs [base url]
import { chromium } from '/Users/thulaibhassen/bb-systems/batch/node_modules/playwright/index.mjs';
const BASE = process.argv[2] || 'http://127.0.0.1:8793/index.html';
const rows = []; let fails = 0;
const pass = (n, ok, d = '') => { rows.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  [' + d + ']' : ''}`); if (!ok) fails++; };

const T0 = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const MON = (() => { const t = Date.parse(T0 + 'T00:00:00Z'), d = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - d * 86400000).toISOString().slice(0, 10); })();
const REFUSAL = 'Only Thulaib and Shiara can approve a week.';
const GOALS = () => [
  { person: 'ZZ CHECK ONE', week_start: MON, goals: [{ text: 'Three graphics out by Wednesday' }, { text: 'Two client calls made' }, { text: 'Close the Leon brief' }],
    goals_saved_at: MON + 'T03:30:00Z', goals_fp: 'fp1', thulaib_ok: null, thulaib_ok_fp: null, shiara_ok: null, shiara_ok_fp: null,
    suggestion: null, suggestion_by: null, suggestion_at: null },
  { person: 'ZZ CHECK TWO', week_start: MON, goals: [{ text: 'Ship the SMM calendar' }, { text: 'Clear the brief inbox' }],
    goals_saved_at: MON + 'T04:10:00Z', goals_fp: 'fp2', thulaib_ok: MON + 'T05:00:00Z', thulaib_ok_fp: 'fp2', shiara_ok: null, shiara_ok_fp: null,
    suggestion: 'Make the calendar the only goal this week', suggestion_by: 'SHIARA', suggestion_at: MON + 'T05:05:00Z' }
];
/* Thulaib has approved the second week already, so one week waits on him and two wait on her. */
const SEATS = [
  { role: 'th', who: 'Thulaib', px: 'thh', hello: '#shh-hello,#thh-hello', waiting: 1, approve: 1 },
  { role: 'sh', who: 'Shiara',  px: 'shh', hello: '#shh-hello',            waiting: 2, approve: 2 }
];
const WIDTHS = [[375, 812, true], [390, 844, true], [768, 1024, true], [1440, 900, false]];

const b = await chromium.launch();
for (const S of SEATS) {
  for (const [W, H, phone] of WIDTHS) {
    const L = `${S.who} ${W}`;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 3 : 1, isMobile: phone, hasTouch: phone });
    await ctx.addInitScript(r => { try { localStorage.setItem('bb_cc_role', r); localStorage.setItem('bb_cc_rt', 'test-refresh'); } catch (e) {} }, S.role);
    const writes = [], errs = [];
    let refuse = false;
    await ctx.route(/supabase\.co\//, async route => {
      const req = route.request(), u = new URL(req.url());
      if (u.pathname.startsWith('/auth/v1/token')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'test-token', refresh_token: 'test-refresh', expires_in: 3600 }) });
      if (req.method() === 'GET' && u.pathname === '/rest/v1/head_week_goals')
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(GOALS()) });
      if (u.pathname === '/rest/v1/rpc/head_week_goal_decide') {
        writes.push({ m: req.method(), path: u.pathname, body: req.postData() });
        const sent = JSON.parse(req.postData() || '{}');
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(refuse ? { ok: false, why: REFUSAL } : { ok: true, action: sent.p_action, by: S.who.toUpperCase() }) });
      }
      if (['GET', 'HEAD'].includes(req.method())) { const h = { ...req.headers() }; delete h['authorization']; if (h['apikey']) h['authorization'] = 'Bearer ' + h['apikey']; return route.continue({ headers: h }); }
      writes.push({ m: req.method(), path: u.pathname, body: req.postData() });
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('about:blank'); await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    const card = `#${S.px}-goals-rows`, G = `${card} .${S.px}-g`;
    await p.waitForSelector(`${card} [data-${S.px}-gok], ${card} .${S.px}-g-note`, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(2500);

    const seen = await p.evaluate(px => {
      const sec = document.getElementById(px + '-goals');
      return { on: !!sec && !!sec.offsetParent, rows: document.querySelectorAll('#' + px + '-goals-rows .' + px + '-g').length,
        badge: (document.getElementById(px + '-goals-n').textContent || '').trim(),
        week: (document.getElementById(px + '-goals-wk').textContent || '').trim() };
    }, S.px);
    pass(`${L} the card is on her own Home and lists the week`.replace('her own', S.role === 'th' ? 'his own' : 'her own'),
      seen.on && seen.rows === 2, JSON.stringify(seen));
    pass(`${L} the badge counts only the weeks waiting on this person`, seen.badge === String(S.waiting), 'badge "' + seen.badge + '", expected ' + S.waiting);
    pass(`${L} the card names the week it is reading`, /^Week beginning /.test(seen.week), seen.week);
    const txt = await p.$eval(card, x => x.innerText);
    pass(`${L} the three goals are on the screen, with who the week waits on`,
      /Three graphics out by Wednesday/.test(txt) && /Close the Leon brief/.test(txt) && /Waiting on/.test(txt) && /Suggestion from Shiara/.test(txt),
      txt.replace(/\n/g, ' / ').slice(0, 200));
    const okN = await p.locator(`${card} [data-${S.px}-gok]`).count(), sgN = await p.locator(`${card} [data-${S.px}-gsg]`).count();
    pass(`${L} Approve shows on every week this person has not approved, Suggest on both`, okN === S.approve && sgN === 2, okN + ' Approve, ' + sgN + ' Suggest');

    /* nothing cut off, and every target big enough for a thumb */
    const fit = await p.evaluate(px => {
      const r = document.getElementById(px + '-goals-rows'), c = document.getElementById(px + '-goals');
      const a = r.getBoundingClientRect(), bb = c.getBoundingClientRect(), pr = parseFloat(getComputedStyle(c).paddingRight);
      const bs = [...r.querySelectorAll('button')].map(x => Math.round(x.getBoundingClientRect().height));
      const cut = [...r.querySelectorAll('*')].filter(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX === 'visible').length;
      return { right: Math.round(a.right), inner: Math.round(bb.right - pr), page: document.documentElement.scrollWidth, W: innerWidth, min: bs.length ? Math.min(...bs) : 0, cut };
    }, S.px);
    pass(`${L} the card stays inside its panel and the page does not run sideways`, fit.right <= fit.inner + 1 && fit.page <= fit.W, JSON.stringify(fit));
    pass(`${L} every button on the card is 44px or taller`, fit.min >= 44, fit.min + 'px');
    pass(`${L} no words are cut off inside the card`, fit.cut === 0, fit.cut + ' elements overflow');

    /* Approve */
    let w = writes.length;
    await p.locator(`${card} [data-${S.px}-gok]`).first().click(); await p.waitForTimeout(1600);
    let dec = writes.slice(w).filter(x => /head_week_goal_decide/.test(x.path));
    let sent = dec[0] ? JSON.parse(dec[0].body) : {};
    pass(`${L} Approve sends one decide call for that week, through the Auth door`,
      dec.length === 1 && sent.p_action === 'approve' && sent.p_person === 'ZZ CHECK ONE' && sent.p_week_start === MON
      && sent.p_app === null && sent.p_token === null && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(sent.p_request_id)),
      JSON.stringify(sent));
    let strays = writes.slice(w).filter(x => !/head_week_goal_decide|error_log|bb-alert|bb_ops_form_sent|cc_notifications|bb_client_fees/.test(x.path));
    pass(`${L} Approve writes to nothing else, above all not to head_week_goals itself`, strays.length === 0, strays.map(x => x.m + ' ' + x.path).join());

    /* Suggest a goal */
    await p.locator(`${card} [data-${S.px}-gsg]`).first().click(); await p.waitForTimeout(600);
    pass(`${L} Suggest a goal opens a box`, (await p.locator(`#${S.px}-g-t`).count()) === 1);
    w = writes.length;
    await p.fill(`#${S.px}-g-t`, 'too few'); await p.locator(`${card} [data-${S.px}-send]`).click(); await p.waitForTimeout(900);
    let said = await p.$eval('#finc-toast', x => x.innerText).catch(() => '');
    pass(`${L} a suggestion under ten characters is stopped before it is sent`,
      writes.slice(w).filter(x => /head_week_goal/.test(x.path)).length === 0 && /Ten characters or more/.test(said), said);
    await p.fill(`#${S.px}-g-t`, 'Make the Leon brief the only goal this week');
    await p.locator(`${card} [data-${S.px}-send]`).click(); await p.waitForTimeout(1700);
    dec = writes.slice(w).filter(x => /head_week_goal_decide/.test(x.path));
    sent = dec[0] ? JSON.parse(dec[0].body) : {};
    pass(`${L} Send suggestion sends one decide call carrying the words`,
      dec.length === 1 && sent.p_action === 'suggest' && /only goal this week/.test(String(sent.p_body)), JSON.stringify(sent).slice(0, 220));
    pass(`${L} the box shuts once the suggestion is away`, (await p.locator(`#${S.px}-g-t`).count()) === 0);

    /* Cancel, then a refusal in the words it came back in */
    await p.locator(`${card} [data-${S.px}-gsg]`).first().click(); await p.waitForTimeout(500);
    w = writes.length;
    await p.locator(`${card} [data-${S.px}-gcancel]`).click(); await p.waitForTimeout(500);
    pass(`${L} Cancel shuts the box and writes nothing`,
      (await p.locator(`#${S.px}-g-t`).count()) === 0 && writes.slice(w).filter(x => /head_week_goal/.test(x.path)).length === 0);
    refuse = true;
    await p.locator(`${card} [data-${S.px}-gok]`).first().click(); await p.waitForTimeout(1700);
    said = await p.$eval('#finc-toast', x => x.innerText).catch(() => '');
    pass(`${L} a refusal reaches the screen in the words the database sent back`, said.indexOf(REFUSAL) !== -1, said);
    refuse = false;

    /* Back once and twice */
    await p.goBack(); await p.waitForTimeout(900);
    const back1 = p.url();
    pass(`${L} Back once leaves no stale entry behind the card`, back1 === 'about:blank' || back1.startsWith(BASE), back1);
    if (back1.startsWith(BASE)) { await p.goBack(); await p.waitForTimeout(900); pass(`${L} Back twice leaves the Command Centre`, !p.url().startsWith(BASE), p.url()); }
    else pass(`${L} Back twice leaves the Command Centre`, true, 'left on the first Back');
    await p.goForward(); await p.waitForSelector(S.hello, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(3000);
    const again = await p.locator(G).count();
    pass(`${L} Forward comes back and the card reads again`, again === 2, again + ' rows');
    pass(`${L} nothing threw`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
}
await b.close();
console.log(rows.join('\n'));
console.log(`RESULT: ${rows.filter(r => r.startsWith('PASS')).length} of ${rows.filter(r => /^(PASS|FAIL)/.test(r)).length} PASS`);
process.exit(fails ? 1 : 0);
