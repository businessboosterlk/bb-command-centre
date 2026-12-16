// scan-cards.check.mjs  (L-CC-050, 7 Dec 2026)
// Runs the founders' scan block (BBA3) out of index.html with the page's REAL
// bbAuthEnsure and bbBearer, a pretend page and a pretend network. Nothing is
// sent anywhere and no password or PIN is used.
//
//   node scan-cards.check.mjs [path/to/index.html]     exit 0 = PASS, 1 = FAIL
//
// It holds one rule: a read that was refused is never drawn as "Clear".
import fs from 'node:fs';
import vm from 'node:vm';

const file = process.argv[2] || new URL('./index.html', import.meta.url).pathname;
const html = fs.readFileSync(file, 'utf8');

// the page's own sign-in renewal, cut out by name
const a0 = html.indexOf('let AUTH_TOKEN=null');
const a1 = html.indexOf('\n', html.indexOf('function bbBearer(){', a0));
if (a0 < 0 || a1 < 0) { console.log('FAIL  cannot find bbAuthEnsure / bbBearer in ' + file); process.exit(1); }
const authSrc = html.slice(a0, a1);

// the scan block: the <script> that holds agentsAllowed and window.BBA3
const mark = html.indexOf('function agentsAllowed(){');
const s0 = html.lastIndexOf('<script>', mark) + '<script>'.length;
const s1 = html.indexOf('</script>', mark);
if (mark < 0 || s1 < 0) { console.log('FAIL  cannot find the scan block in ' + file); process.exit(1); }
const scanSrc = html.slice(s0, s1);

const CARDS = ['client-health','revenue','team','content','ceo-brief','onboarding','anomaly','shoot','lead-stale','no-checkin','invoice-due'];
const ROWS = {
  clients:       [{ id: 1, name: 'Alpha', health: 'red', month: 1 }, { id: 2, name: 'Beta', health: 'amber', month: 2 }],
  invoices:      [{ id: 1, client_name: 'Alpha', amount: 5000, due_date: '2026-11-01', status: 'sent' }],
  tasks:         [{ id: 1, title: 'T1', due: '2026-12-01', client_id: 1 }, { id: 2, title: 'T2', due: '2026-12-02', client_id: 1 }, { id: 3, title: 'T3', due: '2026-12-03', client_id: 2 }],
  content_plans: [{ title: 'Post', scheduled_date: '2026-12-01' }],
  error_log:     [{ message: 'boom', page_name: 'x', occurred_at: '2026-12-06T00:00:00Z' }],
  smm_shoots:    [{ title: 'Shoot', shoot_date: '2099-01-01', status: 'requested' }],
  pipeline:      [{ name: 'Lead', stage: 'new', last_contact_at: null }]
};

function world(net) {
  const els = {};
  const el = (id) => els[id] || (els[id] = {
    id, textContent: '', innerHTML: '', style: {}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
    classList: { add() {}, remove() {}, contains() { return false; } },
    querySelectorAll() { return []; }, appendChild() {}, closest() { return null; }
  });
  const store = { bb_cc_rt: 'refresh-1' };
  const log = { rest: [], renew: 0 };
  const ctx = {
    console: { warn() {}, error() {}, log() {} },
    setTimeout() {}, setInterval() {}, clearInterval() {},
    Promise, Date, JSON, Math, Set, String, Number, parseInt, Array, Object,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { readyState: 'loading', addEventListener() {}, getElementById: el, createElement: () => el('new' + Math.random()), querySelectorAll: () => [], body: el('body'), head: el('head') },
    navigator: {}, bbGate: { isShut: () => true, shut() {}, open() {} },   /* L-CC-054: the renewal uses both */
    SB_URL: 'https://db.invalid', SB_KEY: 'PUBLIC', BB_EMAIL: {}, ROLE: 'th', DEMO_MODE: false,
    fetch: (url, opt) => {
      url = String(url);
      if (url.indexOf('/auth/v1/token') > -1) { log.renew++; return net.renew(log); }
      const table = url.split('/rest/v1/')[1].split('?')[0];
      const bearer = opt.headers.Authorization;
      log.rest.push({ table, bearer });
      return net.rest(table, bearer, log);
    }
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(authSrc + '\n;globalThis.__auth=function(t,e,r){AUTH_TOKEN=t;AUTH_EXP=e;AUTH_ROLE=r;AUTH_REFRESH=null;};', ctx);
  vm.runInContext(scanSrc, ctx);
  return { ctx, els, el, log };
}
const ok   = (rows) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(rows) });
const no   = (st)   => Promise.resolve({ ok: false, status: st, json: () => Promise.resolve({ message: 'refused' }) });
const tick = () => new Promise((r) => setImmediate(r));
async function sweep(w) { w.ctx.BBA3.runAll(); for (let i = 0; i < 40; i++) await tick(); }
const val = (w, k) => w.el('bba3-val-' + k).textContent;
const sub = (w) => w.el('bba3-subtitle').innerHTML;

let fails = 0;
function expect(name, cond, saw) { console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (cond ? '' : '\n        saw: ' + saw)); if (!cond) fails++; }

// 1. THE FRIDAY CASE. Sign-in an hour old; the database refuses the stale token and takes a fresh one.
{
  const w = world({
    renew: () => ok({ access_token: 'FRESH', refresh_token: 'refresh-2', expires_in: 3600 }),
    rest: (t, bearer) => (bearer === 'Bearer FRESH' ? ok(ROWS[t] || []) : no(401))
  });
  w.ctx.__auth('STALE', Date.now() - 60000, 'th');
  await sweep(w);
  const stale = w.log.rest.filter((c) => c.bearer === 'Bearer STALE').length;
  expect('expired sign-in: the reader renews before it reads (0 reads sent with the old token)', stale === 0, stale + ' reads carried the stale token');
  expect('expired sign-in: one renewal for the whole sweep', w.log.renew === 1, w.log.renew + ' renewals');
  expect('expired sign-in: Client Health fills with the real count', val(w, 'client-health') === '2 issues', JSON.stringify(val(w, 'client-health')));
  expect('expired sign-in: Team Tasks fills with the real count', val(w, 'team') === '3 issues', JSON.stringify(val(w, 'team')));
  expect('expired sign-in: no card says Could not read', CARDS.every((k) => val(w, k) !== 'Could not read'), CARDS.map((k) => k + '=' + val(w, k)).join(', '));
}

// 2. REFUSED. The token looks fine by the clock, the database says 401 every time.
{
  const w = world({ renew: () => no(400), rest: () => no(401) });
  w.ctx.__auth('BAD', Date.now() + 3600000, 'th');
  await sweep(w);
  expect('refused read: every card says Could not read', CARDS.every((k) => val(w, k) === 'Could not read'), CARDS.map((k) => k + '=' + val(w, k)).join(', '));
  expect('refused read: no card says Clear', CARDS.every((k) => val(w, k).indexOf('Clear') < 0), CARDS.map((k) => k + '=' + val(w, k)).join(', '));
  expect('refused read: the summary line does not say all clear', sub(w).indexOf('all clear') < 0 && sub(w).indexOf('11 checks could not read') > -1, sub(w));
  const perTable = w.log.rest.filter((c) => c.table === 'error_log').length;
  expect('refused read: retried once, not for ever (2 tries for a 1 read table)', perTable === 2, perTable + ' tries');
  w.ctx.BBA3.open('client-health');
  expect('refused read: the opened card says so too', w.el('bba3-drawer-count').textContent === 'Could not read' && w.el('bba3-drawer-body').innerHTML.indexOf('Could not read') > -1, w.el('bba3-drawer-count').textContent);
}

// 3. NETWORK DOWN. The request never lands.
{
  const w = world({ renew: () => Promise.reject(new Error('offline')), rest: () => Promise.reject(new Error('offline')) });
  w.ctx.__auth('ANY', Date.now() + 3600000, 'th');
  await sweep(w);
  expect('network down: every card says Could not read', CARDS.every((k) => val(w, k) === 'Could not read'), CARDS.map((k) => k + '=' + val(w, k)).join(', '));
}

// 4. TRULY EMPTY. The read works and there is nothing wrong. The look must not change.
{
  const w = world({ renew: () => no(400), rest: () => ok([]) });
  w.ctx.__auth('GOOD', Date.now() + 3600000, 'th');
  await sweep(w);
  expect('truly empty: every card still says Clear', CARDS.every((k) => val(w, k) === '✓ Clear'), CARDS.map((k) => k + '=' + val(w, k)).join(', '));
  expect('truly empty: the summary line still says all clear', sub(w).indexOf('all clear') > -1, sub(w));
}

// 5. ONE TABLE DOWN. Invoices fail, the rest answer.
{
  const w = world({ renew: () => no(400), rest: (t) => (t === 'invoices' ? no(500) : ok(ROWS[t] || [])) });
  w.ctx.__auth('GOOD', Date.now() + 3600000, 'th');
  await sweep(w);
  const bad = ['revenue', 'invoice-due', 'ceo-brief'];
  expect('one table down: only the three invoice cards say Could not read', CARDS.every((k) => (val(w, k) === 'Could not read') === (bad.indexOf(k) > -1)), CARDS.map((k) => k + '=' + val(w, k)).join(', '));
  expect('one table down: the summary line counts the signals and the 3 unread checks', sub(w).indexOf('3 checks could not read') > -1 && sub(w).indexOf('signal') > -1, sub(w));
}

// 6. NOBODY SIGNED IN. The 23 Aug rule still holds: no role, no request.
{
  const w = world({ renew: () => no(400), rest: () => ok(ROWS.clients) });
  w.ctx.ROLE = 'sm';
  await sweep(w);
  expect('not a founder: no request leaves the page', w.log.rest.length === 0 && w.log.renew === 0, w.log.rest.length + ' reads');
}

console.log(fails ? '\nscan-cards.check: FAIL (' + fails + ')' : '\nscan-cards.check: PASS');
process.exit(fails ? 1 : 0);
