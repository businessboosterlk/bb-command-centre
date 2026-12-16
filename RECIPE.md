Reconstructed from the folder on 10 Nov 2026, not written at build time
Last verified: 2026-12-07, CC SCAN CARDS FIX (the founders' scan cards say Could not read on a refused read, L-CC-050). Before that 2026-11-30, HEAD GOALS APPROVAL (the week goals card in both role Homes). Before that 2026-11-10, housekeeping chat (reconstructed, not rebuilt).

# RECIPE: BB Command Centre (the whole system, root of the repo)
Kind: system
Live: https://businessboosterlk.github.io/bb-command-centre/ (named in MASTER-PROMPT.md and `home/RECIPE.md`). Which commit is live today is not known from the folder.
Ignore: index-work.html, index-rollback-*.html, BB_Command_Centre_LIVE (12).html

Checked by `python3 ~/bb-systems/qa/recipe-check.py <this folder>`. A fresh chat rebuilds from this file
alone. Anything that lives only in a chat is lost: write it here or it did not happen.

## 1. What it is
Thulaib's daily cockpit and the team's: pages for finance, clients, pipeline, tasks, team, alerts and the agents that watch them.
One single file app from before the 9 Sep 2026 stack standard, so it is legacy and a cast from it says so. It signs in by name and
PIN held locally, not by Supabase Auth, so it reads the database as the anon key. MASTER-PROMPT.md calls it "in production" and
says a broken page blanks the CEO's view of the business. Two parts of it already have their own recipes: `home/RECIPE.md`
(Thulaib Home) and `handoff/RECIPE.md` (the Send a task database change). This file covers the root.
Since 30 Nov 2026 both role Homes carry the week goals approval card, the first write path either Home has: one call
per press to the `head_week_goal_decide` function, never a table write. The rail it belongs to is
`~/bb-systems/head-week-goals` and the card is written up in `home/RECIPE.md`.

## 2. Where the source lives
- This folder, a git repo on branch `main`, remote origin `git@github.com:businessboosterlk/bb-command-centre.git`. The repo is public (GitHub Pages).
- `index.html`: the app, one file. `qa-check.py` is its pre-deploy check. `inspo-hub.html` and `inspo-hub.webmanifest` are the Inspo Hub, a second installable page.
- `LANDMINES.md` is the L-CC register and `MASTER-PROMPT.md` the standing boot prompt. Both are in `.gitignore`, so they never publish.
- `.github/workflows/`: nine scheduled agents (client health, content overdue, daily ops report, finance, midday check-in, morning briefing, outage monitor, shoot tracker, stuck video).
- `finance-agent/`: its SQL and a test, plus `backups/`. `handoff/` and `home/`: the two sub-builds with their own recipes.
- Database: Supabase project `yyviiwnqgphyklcoijyd`. Every table the page reads needs an anon read, see section 6.
- Rollback copies: `index-rollback-20260730.html` and the `.backups` folder sit beside it.

## 3. Rebuild from nothing
```bash
git clone git@github.com:businessboosterlk/bb-command-centre.git ~/bb-command-centre
cd ~/bb-command-centre
python3 qa-check.py
# not known: there is no build step; index.html is edited by hand and the sub-builds are listed in home/RECIPE.md and handoff/RECIPE.md
```

## 4. Gates
```bash
cd ~/bb-command-centre
python3 qa-check.py
python3 -m http.server 4400 --bind 127.0.0.1
# then open http://127.0.0.1:4400/index.html?selftest after signing in. Or run runSelfTest() in the console
```
`qa-check.py` must exit 0 (it also runs `node --check` on every inline script and, since 7 Dec 2026, `node scan-cards.check.mjs`, 16 checks on the scan cards, and `node login.check.mjs`, 19 checks on the sign-in screen in a real browser with the mouse crossing the cards). Since 16 Dec 2026 it also runs `node session.check.mjs` (18 checks, the sign-in stays alive), `node back.check.mjs` (10 checks, Back never leaves the app) and `node pages.check.mjs --quick` (every page opened for both founders and Demo, phone and desk); the whole gate takes about three minutes and needs the internet. Before a large change also run `node pages.check.mjs` with no flag, which presses one of every kind of button and takes longer. LANDMINES.md says the self test runs 62 checks. For
the Thulaib Home and Send a task checks, follow `home/RECIPE.md` and `handoff/RECIPE.md`.

## 5. Deliver or deploy
```bash
cd ~/bb-command-centre
git status --short
git log --oneline -3
# not known: the folder holds no deploy script; the public copy is GitHub Pages, so a deploy is a push of main
git push origin main
```
Only on Thulaib's yes (MASTER-PROMPT.md: any deploy to live is a stop and ask). Then load the live address and confirm the change there.

## 6. Finishing touches
- Never edit index.html without a rollback you have verified exists, by hash | why: the first recorded rollback was wrong on this machine | held by: LANDMINES.md#personally verified
- Every table the page reads keeps an anon read grant and a public policy, checked by count after any RLS change | why: a table tightened to signed in only gave a hard 401 and blanked finance and clients for the CEO | held by: LANDMINES.md#L-CC-001
- Never loosen the crm_ tables | why: they are the client product tenant wall | held by: LANDMINES.md#crm_
- A block inside index.html says things through `fincToast`, never through `toast` | why: `toast` is written inside another closure, so `typeof toast === 'function'` is false in both role Home blocks and every message was silently dropped for three weeks | held by: LANDMINES.md#silent toast
- A page write that must be refused for most people is refused by Postgres, never by the page | why: the role in sessionStorage decides what is DRAWN and must never decide what is ALLOWED. The week goals card holds UPDATE on the five goal columns and on none of the approval ones, so an approval sent as the anon key comes back refused and the card shows the words the database sent | held by: home/goals.check.mjs#a refusal reaches the screen
- A reader never answers an empty list for a refused read: it renews the sign-in first, retries once on 401 and answers null, and the screen says Could not read | why: with a sign-in over an hour old all eleven founders' scan cards said Clear while the database refused 28 reads on 4 Dec | held by: scan-cards.check.mjs#refused read: every card says Could not read
- Sign-in cards stay centred, the two not chosen dim, nothing opens over the sign-in screen | why: "i told you to check for bugs and still thier are bugs" beside a photograph of the TH disc 14px left of his name, 7 Dec 2026 | held by: login.check.mjs#centre line
- Run qa-check.py before any bulk find and replace reaches a browser | why: a font name swap broke a whole inline script and left every page blank (L-CC-034) | held by: qa-check.py#node --check

## 7. Cast a copy
Not a cast source. Other BB systems copy parts of it (the push block, the From card, the self test harness), never the whole file. Never
edit a copy's parts by hand; the shared parts are byte for byte copies (see `handoff/parts`). The frozen masters for client work are elsewhere.

## 8. Not on disk
- Which commit is live right now: not known from the folder; compare the live file with HEAD by hash.
- The GitHub Pages and Actions settings and their secrets (a key, held in the repo settings on GitHub).
- The database itself: its tables, grants and policies live in Supabase, only SQL files for parts of it are here.
- Other chats edit this repo in worktrees under `.claude/worktrees`, so a stale warning from the checker can be another chat's edit.
- On 30 Nov 2026 index.html also carried an uncommitted money restructure from another sitting, with its own before copy in
  `handoff/index-before-money-restructure-20261125.html`. It is not recorded here and was not committed by the goals card run.

## 9. Run costs
- 2026-11-30 | first | 21 points | the week goals approval card in both role Homes (written up in `home/RECIPE.md`).
  The 21 points are the whole rise of the week between the start and end readings, 13 to 34, shared with two other
  chats building at the same time, so it is the ceiling on this run and not its own share. NO CREW: hand edited
  between the file's own markers.
- Older root work has no cost row: this file was reconstructed on 10 Nov 2026, after the fact.

## Shared Task Book (20 Nov 2026, TASK BOOK SYNC chat)
- `tasks` is ONE table shared by the Command Centre, the SMM Workspace and the Video System. Real state columns: `done`, `completed_at`, `due`, `updated_at`. Never write `completed`, `status`, `deadline` or `due_date` (they do not exist; PGRST204).
- Every app polls `tasks` every 30 seconds and on tab focus (fresh read, signature compare, skip while a modal or field is in use) so a tick anywhere shows everywhere.
- Command Centre: `ccAssignKey` / `ccAssignMatches` normalise `assign` (codes, names, legacy initials); `ccTaskApply` writes both `D.tasks` and `TASKS`; `ccTaskSyncNow()` forces a pull.
- SMM Workspace: `smmMyTasks()` is the personal list (My Tasks, badge, calendar, popup); boards and client pages read all tasks; `smmTaskSyncNow()`.
- Video System: `vsTaskDone`, `vsTaskDue`, `vsTickTask`; heads and admins see every client task; `vsTaskSyncNow()`.
- Registered as L-073 in `~/.claude/skills/bb-rock-solid/LANDMINES.md`.
