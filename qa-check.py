#!/usr/bin/env python3
"""
BB Command Centre — pre-deploy QA check.
Catches the class of bugs that ship silently in a single-file HTML app:
  1. onclick/onchange handlers that call a function that is never defined
  2. showPage('x') targets that have no matching page / case
  3. duplicate element id="" attributes
Run:  python3 qa-check.py
Exits non-zero (blocks commit) if any real problem is found.
"""
import re, sys, pathlib

HTML = pathlib.Path(__file__).with_name("index.html")
src = HTML.read_text(encoding="utf-8")

# ---- 1. collect every function name that IS defined -------------------------
defined = set()
defined |= set(re.findall(r'function\s+([A-Za-z_$][\w$]*)\s*\(', src))          # function foo(
defined |= set(re.findall(r'(?:window\.)?([A-Za-z_$][\w$]*)\s*=\s*function', src))  # foo = function
defined |= set(re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(', src))  # const foo = (
defined |= set(re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?[A-Za-z_$][\w$]*\s*=>', src))  # const foo = x =>
defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))              # window.foo =

# JS built-ins / DOM globals that are always available
BUILTINS = {
    'alert','confirm','prompt','console','setTimeout','setInterval','clearTimeout','clearInterval',
    'parseInt','parseFloat','JSON','Math','Date','Object','Array','String','Number','Boolean',
    'event','this','window','document','localStorage','sessionStorage','fetch','Promise',
    'requestAnimationFrame','encodeURIComponent','decodeURIComponent','isNaN','return','if','for',
    # browser constructors used inside handlers (new Event('change') on the Finance month picker, 7 Oct 2026)
    'Event','CustomEvent','KeyboardEvent','MouseEvent','Set','Map','URL','URLSearchParams','RegExp','Error',
    'while','typeof','new','void','delete','await','async','function','true','false','null','undefined',
    # CSS functions that appear inside inline style="" strings set within handlers
    'var','calc','rgb','rgba','hsl','hsla','url','translate','translateX','translateY','scale','rotate','linear',
}

# ---- 2. scan inline handlers ------------------------------------------------
problems = []
for m in re.finditer(r'on(?:click|change|input|submit|keyup|keydown|mouseover|blur|focus)\s*=\s*"([^"]+)"', src):
    code = m.group(1)
    # find top-level function calls: name(  not preceded by a dot
    for call in re.finditer(r'(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(', code):
        name = call.group(1)
        if name in BUILTINS or name in defined:
            continue
        problems.append(f"UNDEFINED FUNCTION  '{name}(' called in handler: {code[:70]}")

# ---- 3. showPage targets must exist -----------------------------------------
page_targets = set(re.findall(r"showPage\(\s*'([a-zA-Z0-9_]+)'", src))
for t in sorted(page_targets):
    has_page = f'id="page-{t}"' in src or f"id='page-{t}'" in src
    has_case = f"=== '{t}'" in src or f'=== "{t}"' in src or f"page === '{t}'" in src
    if not (has_page or has_case):
        problems.append(f"BROKEN showPage  showPage('{t}') has no page-{t} element and no matching case")

# ---- 4. duplicate ids -------------------------------------------------------
ids = re.findall(r'\sid="([^"]+)"', src)
seen, dupes = set(), set()
for i in ids:
    if i in seen: dupes.add(i)
    seen.add(i)
for d in sorted(dupes):
    problems.append(f"DUPLICATE id  id=\"{d}\" appears more than once")

# ---- 5. every inline <script> must parse (added 2026-10-07) ------------------
# The platform restyle swapped a font name inside a single-quoted JS string and
# one bad quote killed the whole script block: 20 functions vanished, every page
# blank. Checks 1 to 4 cannot see that. node --check can.
import shutil, subprocess, tempfile, os
node = shutil.which("node") or os.path.expanduser("~/.local/node/bin/node")
if os.path.exists(node):
    blocks = re.findall(r'<script(?![^>]*\bsrc=)(?![^>]*type="(?:application/ld\+json|application/json)")[^>]*>(.*?)</script>', src, re.S)
    with tempfile.TemporaryDirectory() as tmp:
        for n, body in enumerate(blocks):
            f = pathlib.Path(tmp) / f"s{n}.js"
            f.write_text(body, encoding="utf-8")
            r = subprocess.run([node, "--check", str(f)], capture_output=True, text=True)
            if r.returncode:
                msg = [l for l in r.stderr.splitlines() if "Error" in l][:1]
                problems.append(f"SCRIPT DOES NOT PARSE  inline script {n}: {(msg or ['?'])[0][:120]}")
else:
    problems.append("SCRIPT PARSE CHECK SKIPPED  node not found; install it or fix the path")

# ---- 6. Team Score (6 Nov 2026): page, nav, loader, and the two copies match their sources byte for byte ---------
TS_DIR = HTML.parent / "team-score"
if 'id="page-teamscore"' not in src:
    problems.append("TEAM SCORE  #page-teamscore is missing")
if "{ nav:'teamscore'" not in src:
    problems.append("TEAM SCORE  NAV9 has no teamscore entry, so the nav item is hidden (L-CC-018)")
if "page === 'teamscore'" not in src or "function loadTeamScore(" not in src:
    problems.append("TEAM SCORE  showPage has no teamscore branch or loadTeamScore is not defined")
if src.count("@@BBCC_TEAMSCORE_BEGIN@@") != 1 or src.count("@@BBCC_TEAMSCORE_END@@") != 1:
    problems.append("TEAM SCORE  the fenced block should appear exactly once")
for name, source in (("engine.js", pathlib.Path.home() / "bb-consultancy/murali/demo-build/demo-out/engine.js"),
                     ("ts-adapter.js", pathlib.Path.home() / "bb-systems/team-score/ts-adapter.js")):
    copy = TS_DIR / name
    if not copy.exists():
        problems.append(f"TEAM SCORE  team-score/{name} is missing")
    elif source.exists() and copy.read_bytes() != source.read_bytes():
        problems.append(f"TEAM SCORE  team-score/{name} differs from {source}; copy it again, never edit the copy")

# ---- 7. Scan cards (L-CC-050, 7 Dec 2026): a refused read is never drawn as "Clear" -----------------------------
SCAN = HTML.with_name("scan-cards.check.mjs")
if not SCAN.exists():
    problems.append("SCAN CARDS  scan-cards.check.mjs is missing (L-CC-050)")
elif os.path.exists(node):
    r = subprocess.run([node, str(SCAN), str(HTML)], capture_output=True, text=True)
    if r.returncode:
        bad = [l.strip() for l in r.stdout.splitlines() if l.startswith("FAIL")]
        problems.append(f"SCAN CARDS  {len(bad)} check(s) failed, first: {(bad or ['?'])[0][:140]} (L-CC-050)")

# ---- 8. Sign-in screen (L-CC-051 to 053, 7 Dec 2026): cards centred, dim works, nothing opens over it ----------
LOGIN = HTML.with_name("login.check.mjs")
if not LOGIN.exists():
    problems.append("SIGN-IN SCREEN  login.check.mjs is missing (L-CC-051)")
elif os.path.exists(node):
    r = subprocess.run([node, str(LOGIN), str(HTML)], capture_output=True, text=True)
    if r.returncode:
        bad = [l.strip() for l in r.stdout.splitlines() if l.startswith("FAIL")]
        problems.append(f"SIGN-IN SCREEN  {len(bad)} check(s) failed, first: {(bad or ['?'])[0][:140]} (L-CC-051)")

# ---- 9. The faults of 15 Dec 2026, each with a check that was seen to fail on the old page ----------
# session: the sign-in never dies quietly (L-CC-054). back: Back never throws anybody out (L-CC-057).
# pages: every page opens for both founders and Demo, on a phone and a desk, with no script error, no refused read, no broken words,
# no list cut at 1,000 rows (L-CC-055) and nothing real in Demo (L-CC-056). It needs the internet and takes about four minutes.
for f, what, lesson, extra in (("session.check.mjs", "SIGN-IN LIFE", "L-CC-054", []), ("back.check.mjs", "BACK BUTTON", "L-CC-057", []), ("pages.check.mjs", "EVERY PAGE", "L-CC-055", ["--quick"])):
    C = HTML.with_name(f)
    if not C.exists():
        problems.append(f"{what}  {f} is missing ({lesson})")
    elif not os.path.exists(node):
        problems.append(f"{what}  {f} could not run, no node at {node} ({lesson})")
    else:
        r = subprocess.run([node, str(C), str(HTML), *extra], capture_output=True, text=True)
        if r.returncode:
            bad = [l.strip() for l in r.stdout.splitlines() if l.startswith("FAIL") or "NOT RUN" in l]
            problems.append(f"{what}  {len(bad)} check(s) failed, first: {(bad or [r.stderr.strip()[-140:] or '?'])[0][:200]} ({lesson})")

# ---- report -----------------------------------------------------------------
problems = sorted(set(problems))
if problems:
    print("\n❌ QA CHECK FAILED — fix before deploying:\n")
    for p in problems:
        print("   • " + p)
    print(f"\n{len(problems)} issue(s) found.\n")
    sys.exit(1)
print("✅ QA check passed — no broken handlers, pages, or duplicate ids.")
