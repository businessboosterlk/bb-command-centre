# RECIPE: Thulaib Home (Command Centre, role th), the three Shiara Home gaps and the week goals card in both
Kind: system
Live: on main since 9 Nov 2026 on Thulaib's typed yes (bb_pending 1606), at https://businessboosterlk.github.io/bb-command-centre/. Thulaib Home is commit dc8b4b9, Shiara gaps 1 to 3 are b5945a6. The week goals card in both Homes is cc8a295, live on main since 30 Nov 2026 on Thulaib's typed yes "Put it live" (bb_pending 2468).
Last verified: 2026-11-30, by HEAD GOALS APPROVAL (the Goals this week card in both Homes: 110 of 110 on home.check.mjs, 160 of 160 on the new goals.check.mjs, 210 of 210 on the click path). The card went live the same evening: `claude/head-goals-approval-card` (cc8a295, cut from origin/main so it carried this card alone) was fast forwarded onto main as ff2a8f7 on his typed yes.
Previous: 2026-11-09, by THULAIB SHIARA DASHBOARDS 2

Checked by `python3 ~/bb-systems/qa/recipe-check.py <this folder>`. A fresh chat rebuilds from this file
alone. Anything that lives only in a chat is lost: write it here or it did not happen.

## 1. What it is
The first screen Thulaib sees when he signs in to the Command Centre as CEO. It replaces the old Dashboard for role
`th` only. Top to bottom: a greeting, a push card "Only you can clear these today" with his three newest open
decisions (Done closes one, Decide opens the console), five glance tiles (Money in this month, Sales and spend,
Clients, Your backlog, Shiara's backlog), the Team table off the Send a task board with the From card and the Stuck
strip under it, the owner duties ledger "How this business runs" with a tick per duty per cycle. Last comes a "More today"
fold that borrows the old Dashboard's panels while it is open. His menu is reordered (Home, Team, Money, Clients,
Leads, Decisions, Systems, then More) and a phone gets a five tab bar (Home, Team, Money, Clients, More).
Shiara's Home is untouched apart from three gaps: Last check names its client, Apps lists the Video System, Graphic
System, SMM Workspace and the two inboxes.
Since 30 Nov 2026 both Homes carry the same card, "Goals this week": one row per person whose head saved their three
week goals, the three goals as they were written, who has approved, who has not and two buttons. Approve signs
the week off. Suggest opens a box of at least ten characters and sends the words to that person's own dashboard. The
badge counts only the weeks waiting on the head who is looking. This is the week goals rail's approval step; the
rail itself is `~/bb-systems/head-week-goals` and its own RECIPE.md holds the lock, the seams and the four apps.
Legacy stack: the Command Centre is a single file app from before the 9 Sep 2026 stack standard. This is an added
block inside it, not a new system.

## 2. Where the source lives
- `../index.html`, between `@@BBCC_THULAIB_HOME_BEGIN@@` and `@@BBCC_THULAIB_HOME_END@@`, straight after the Shiara
  block. Page `#page-thhome`, CSS prefix `thh-`, one state object `TH`, public surface `window.BBTH` (state, reload,
  selfcheck). It adds, wraps and moves by id. It edits no existing function, not NAV9, not the Send a task block.
- This folder: `home.check.mjs` (every button, phone and desk), `after-shots.mjs` (the pictures), `make-checkcopy.sh`
  and `gzserve.mjs` (sign in stubbed copies for the layout and speed checks).
- `../handoff/parts/clickpath.check.mjs` knows his Home: it expects Home as the first screen for role th and the More
  opener in his menu.
- The mould, the cast brief and the mockup are in `~/Downloads/THULAIB-SHIARA-DASHBOARDS/` (MOULD.md, BUILD-BRIEF.md,
  thulaib-dashboard-mockup.html). They stay out of this repo because the repo is public and they carry money figures.
- The goals card: inside each Home block, markup straight after the push card in his and before `.shh-lower` in
  hers. Ids `thh-goals` and `shh-goals`, state `TH_GOALS` and `SH_GOALS`, on the surface as `BBTH.goals()` and
  `BBSH.goals()` with `reloadGoals`. `home.check.mjs` covers it in the Home run and `goals.check.mjs` is its own
  click path, both roles at 375, 390, 768 and 1440.
- Database: reads `head_week_goals` for this Monday and writes only through the `head_week_goal_decide` function,
  one call per press, `p_app` and `p_token` null because the Command Centre comes in through Supabase Auth, plus a
  fresh `p_request_id` uuid each time so a double press cannot count twice. The page never touches the table: it
  holds UPDATE on the five goal columns and on none of the approval ones, so a direct write is refused by Postgres.
  Plus the existing `bb_pending_close` function for Done. No table, policy or function was
  added. Reads: bb_pending, invoices and pipeline (signed in only), bb_ads_daily, clients, video_projects,
  bb_handoff_board.

## 3. Rebuild from nothing
The block is hand written from the cast brief; there is no generator. To rebuild, read MOULD.md and BUILD-BRIEF.md,
then the Shiara block as the pattern. Write the block after `@@BBCC_SHIARA_END@@`. To find what is there now:
```bash
cd ~/bb-command-centre
grep -n "@@BBCC_THULAIB_HOME" index.html
git log --oneline -5 -- index.html home
```

## 4. Gates
Run from this folder. Every check stubs the sign in and refuses every write, so nothing reaches the database.
```bash
(cd .. && python3 -m http.server 8793 --bind 127.0.0.1 &)
node home.check.mjs http://127.0.0.1:8793/index.html
node ../handoff/parts/handoff.check.mjs
node ../handoff/parts/clickpath.check.mjs http://127.0.0.1:8793/index.html both
zsh make-checkcopy.sh /tmp/cc-checkcopy
node gzserve.mjs /tmp/cc-checkcopy 8795 &
node ~/bb-systems/qa/device-views.mjs http://127.0.0.1:8795/th.html --brand '.sidebar-head img' --heading '#thh-hello' --content '#page-thhome'
node ~/bb-systems/qa/speed.mjs http://127.0.0.1:8795/th.html --kind system --ready '#thh-team-body table' --press '#thh-tabbar [data-thh-tab=team],#thh-tabbar [data-thh-tab=money],#thh-tabbar [data-thh-tab=clients],#thh-tabbar [data-thh-tab=home]'
python3 ~/bb-consultancy/house_style.py /tmp/th-copy.txt
node goals.check.mjs http://127.0.0.1:8793/index.html
python3 ../qa-check.py
python3 ~/.claude/skills/bb-rock-solid/guard.py ../index.html
node ~/bb-systems/head-week-goals/checks/suggestion-fits.mjs http://127.0.0.1:8793/index.html
```
What each showed on 30 Nov 2026, the goals card sitting:
- goals.check.mjs: 160 of 160 pass (Thulaib and Shiara at 375, 390, 768 and 1440). home.check.mjs: 110 of 110 pass,
  up from 86 with fourteen new lines for the card.
- clickpath.check.mjs: 210 of 210 pass, 115 touchpoints pressed. qa-check.py: PASS, no broken handler, page or
  duplicate id. guard.py on index.html: PASS with one warn that was already there (renderShootCalendar in two
  blocks).
- `BBTH.selfcheck()` 15 of 15 pass phone and desk, `BBSH.selfcheck()` 11 of 11 pass phone and desk.
- house_style.py on the card's 29 visible strings: all 8 checks OK.
- suggestion-fits.mjs: PASS, nothing cut off at four widths, and `--prove` PROVED 8 faults with the wrapping taken
  off, so the check can fail.
- device-views.mjs: still FAIL 2 (PHONE NO HEADING, DESK NO BRAND). Proved not mine: the same two fails come back
  from `git show HEAD:index.html` served on its own port.
- speed.mjs was NOT run this sitting. The four speed fails below are from 9 Nov and the card adds one small read to
  the same page.
- Nothing was filed in any live table. The test week is served to the page by the route stub under names nobody
  holds, ZZ CHECK ONE and ZZ CHECK TWO. `head_week_goals` still holds 0 rows.

What each showed on 9 Nov 2026:
- home.check.mjs: 86 of 86 pass.
- handoff.check.mjs: 86 of 86 pass. clickpath.check.mjs: 210 of 210 pass, 115 touchpoints pressed.
- house_style.py on the block's visible strings: all 8 checks OK.
- device-views on his Home: the phone passes everything (heading in the middle, full width, safe areas read).
  The desk FAILS one line, DESK NOT LEVEL: his greeting starts at x=256 and the brand mark sits at x=16 inside the
  sidebar. That is the sidebar shell every Command Centre page has. It is a known fail, not a pass.
- speed on his Home: 8 of 12 pass (weight 626 KB, first paint 538 ms, worst tap 48 ms). It FAILS four: first useful
  screen 3,590 ms against 3,000, layout shift 0.214 against 0.1, reload 3,048 ms against 1,000 and reload bytes
  586 KB against 200. Shiara's Home on main fails the same four. The cause is the shell: one file that is read again
  whole on every reload and that paints the old Dashboard before a role Home takes over. The fix sits outside this
  block and is logged in bb_pending.
- The iOS Simulator look was not done in this sitting. The phone pictures come from a phone sized browser.

## 5. Deliver or deploy
Went live on 9 Nov 2026 on Thulaib's typed yes (bb_pending 1606), and the goals card on 30 Nov 2026 on his typed yes
(bb_pending 2468). A later change goes the same way, only on his yes. When the checkout is dirty with another chat's
work, as it was on 30 Nov, never check main out here: push the branch tip onto main instead, which only works if it
is a fast forward, then bring the local ref along.
```bash
cd ~/bb-command-centre
git fetch origin
git merge-base --is-ancestor origin/main origin/<branch>   # must exit 0
git push origin origin/<branch>:refs/heads/main
git fetch origin main:main
```
From a clean checkout the old way still holds:
```bash
cd ~/bb-command-centre
git fetch origin
git merge --ff-only claude/thulaib-shiara-dashboards-2-571fd9
git push origin main
```
Then open the live address, sign in as Thulaib and confirm Home is the first screen. The after pictures go to
`~/Downloads/THULAIB-SHIARA-DASHBOARDS/` and to Thulaib directly, never into this repo:
```bash
node after-shots.mjs http://127.0.0.1:8793/index.html after
```
With no rows file the two owner only tiles read as signed out. A rows file read on the day (kept outside the repo)
goes in as a third argument.

## 6. Finishing touches
- a failed or signed out read says Not read, never a zero | why: a zero on Money reads as no money came in | held by: home.check.mjs#no tile says Not read
- one Send a task button on a screen: the head button hides when the top bar has one | why: two orange buttons a thumb apart, seen in the first pictures | held by: home.check.mjs#one Send a task on the screen
- the push card and the Team table hold their height while they load | why: the page jumped about 570px when the decisions arrived | held by: ../index.html#TH_HOLD
- the heights are remembered per screen width, heights only and never content | why: a longer decision makes a taller card next time | held by: ../index.html#bb_th_heights
- his Home takes the screen in the same frame the app appears after a sign in | why: the old Dashboard flashed first | held by: ../index.html#takes the screen in the same frame
- leaving Home with the fold open puts every borrowed panel back first | why: the old Dashboard opened with holes in it | held by: home.check.mjs#leaving Home with the fold open
- the top bar word matches the menu word: Money for finance, Systems for agents | why: the menu said Money and the bar said Finance | held by: ../index.html#TH_TITLE
- the red error badge sits above his tab bar | why: it covered the More tab on a phone | held by: ../index.html#bb-bug-badge{bottom
- the tab bar sits on the bottom edge with 44px targets and the home bar inset | why: every device its own view, 30 Oct 2026 | held by: home.check.mjs#tab bar sits on the bottom edge
- on a phone the Team table heads wrap and shrink so the table stays inside its card | why: Overdue ran past the card edge in the first phone picture | held by: home.check.mjs#Team table stays inside its card
- cost per lead is marked derived and is left out when there is no form lead | why: BB-METRICS.md has no such metric | held by: ../index.html#DERIVED
- Done sends one bb_pending_close and nothing else | why: no new write path without his typed yes | held by: home.check.mjs#Done sends one bb_pending_close
- a duty tick writes nothing to the database | why: the owner duties table waits for his yes (bb_pending 1605) | held by: home.check.mjs#a tick writes nothing
- Back once returns to the last page and Back twice leaves cleanly | why: bb-click-path, 17 Sep 2026 | held by: home.check.mjs#Back twice leaves
- Switch shows the sign in screen and his Home lets go of everything it moved | why: Shiara signs in on the same device | held by: home.check.mjs#Switch shows the sign in screen
- More in his menu opens the rest of the menu | why: the click path check pressed it and nothing opened | held by: ../handoff/parts/clickpath.check.mjs#More opens the rest of his menu
- every message from either Home block goes through `say()`, never straight to `toast` | why: `toast` is written inside another closure, so `typeof toast === 'function'` was false in both Homes and every refusal was silently dropped. `fincToast` is the global one. Found on 30 Nov 2026 by two red lines in the goals click path; the Done button in the push card had been giving no feedback since 9 Nov | held by: home.check.mjs#a refusal reaches the screen
- an answer that is not a jsonb object is never read as a yes | why: the check harness answers a stubbed write with `[]`, an array, which `typeof out === 'object'` happily took for a success | held by: ../index.html#Array.isArray(out)
- the ten character floor on a suggestion is checked in the page before the call flies | why: a head should not wait for a round trip to be told to write more | held by: goals.check.mjs#a suggestion under ten characters
- the buttons go dead while a press is in the air and come back on a refusal | why: two approvals from one press | held by: goals.check.mjs#Approve writes to nothing else
- an approval reads stale once the goals are rewritten | why: a head approved three goals, the head of that person then changed them and the sign off still read as given | held by: ../index.html#goalsState
- his badge counts what waits on him and hers what waits on her | why: the client side role decides what is DRAWN and must never decide what is ALLOWED, so the count is per viewer while the database decides who may write | held by: goals.check.mjs#badge counts

## 7. Cast a copy
A Home for another role copies this block's shape, as this one copied Shiara's: its own page id, its own CSS prefix,
a snapshot of the menu before it is reordered and restored on leave, a wrap around whatever `showPage` is at the
time, a tab bar that is hidden from 901px up. Every borrowed element is recorded with its parent and next sibling
before it moves. Then copy `home.check.mjs`, change the role and the ids and add a row to
`~/bb-systems/MODULE-REGISTRY.md`. Any fixed floating badge must be lifted above the new tab bar.

## 8. Not on disk
- A look on Thulaib's own iPhone and on the iOS Simulator.
- Pictures taken with a real sign in. The ones sent on 9 Nov 2026 used a sign in stub with the invoices and leads
  answered from real rows read that morning.
- The owner duties table (bb_pending 1605) and the contracts table (bb_pending 1599): both wait for his typed yes.
  Until 1605, duty ticks live on the device only.
- The goals card seen with a real week in it. On 30 Nov 2026 `head_week_goals` held 0 rows, so every picture and
  every check used a stubbed week under names nobody holds. The first real week lands when a head saves goals.
- The goals card on the iOS Simulator, and `speed.mjs` with the card in place.

## 9. Run costs
- 2026-11-30 | first | 21 points | the Goals this week card in both Homes. The 21 points are the whole rise of the
  week between the start and end readings (13 to 34), shared with two other chats building at the same time, so it
  is the ceiling on this card and not its own share. The ledger row was opened without a --week reading, which is
  why the share cannot be split out. NO CREW: a block inside one legacy single file app, no mould and no parts to
  cast. Fable at 49 per cent. First try yes, sent back no, fault out no. Skills warning: 6 of 8 opened, bb-brain and
  bb-speed missed, both repeats this week.
