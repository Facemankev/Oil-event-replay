# ALPHA-1: one paper-research application

Issue #58, stacked on draft #56 at its requested head. New entry point:
`alpha/index.html`. The existing dashboard, research, source prices,
paper accounts and Gold × Desk stylesheet are unchanged.

## Try it

Public preview: **[Open Alpha 1](https://market-ripple-alpha-one-review.g86hz2pjsh.chatgpt.site/alpha/)**.
Sites confirms public, active publication; no ChatGPT sign-in or private
dataset is required. App code and fixtures match the allowlisted bundle
exercised by the browser tests. This executor’s outbound policy blocked an
additional anonymous HTTP visit to the deployed hostname; hosted Safari
behaviour still needs physical-device review. Local and CI browser tests
exercise the exact static bundle, not a mocked page.

Separate **[draft PR #59](https://github.com/Facemankev/Oil-event-replay/pull/59)**
targets `dad/signal-1-ratings`, not main. No merge or production-site change.

From the repository root, with Python 3.12+ and Node 22+:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/alpha/`. On Windows use `py -m http.server 8000`.
No package install, API key, backend or paid subscription is needed.

1. **Home:** choose the fictional storm or output cut. The three questions
   stay in place. Current watches explicitly say that no live feed exists.
2. **Discovery:** open the comparable event list for occurrence/publication
   clocks, sources, similarities and weaknesses. The unchanged matcher ranks
   event facts, never outcomes. Historical price reactions are unavailable
   in this public projection. Explore the clearly synthetic SIGNAL-1
   statistics, both outcomes and cost scenarios. A £1-per-leg example can
   eliminate a Possible rating. No independent Likely validation exists.
3. **Portfolio:** start with £50 virtual cash. Tick manual consent, choose
   £1–£10, then confirm an exercise. Advance fictional steps and review a
   sale. The next step can lose money; missing quotes block fills and
   valuation without substituting an earlier price. Reset and backup restore
   need confirmation. No rating or imported file can authorise a purchase.
4. **Results:** inspect the practice ledger, then record a new observation
   at the browser's present clock. Append a genuinely later reference. The
   original baseline never changes, including missing values. Export your
   journal before clearing browser data or using a different device.

Synthetic quotes use the unchanged accounting engine's internal `BRENT`
reference identifier. They are **not real Brent observations**, verified
trading sessions or actual FX. The teaching account uses zero friction and
a fictional 1:1 unit conversion. Its results are not a historical strategy
evaluation. Discovery's separate cost scenarios retain the existing checks.

## Privacy and deployment

`python3 -m alpha.build --check` verifies generated public fixtures.
`python3 -m alpha.build --output work/alpha-public` creates a **new empty**
allowlisted static bundle with all runtime dependencies and a root redirect.
Serve that directory to reproduce the published build. Do not deploy the
whole repository or a private `work/` directory.

The bundle includes only app code, the existing policy/design/accounting/
matching contracts, explicitly synthetic teaching fixtures, and authored
event summaries with public bibliographic facts and links. It excludes all
vendor price series, measured historical returns, private screen reports,
databases, credentials and runtime state. `PUBLIC-MANIFEST.json` lists every
file. The public event projection contains no price reactions.

Compact private SIGNAL-1 JSON imports are read through the browser File API
in tab memory only. No upload, localStorage copy, export inclusion, analytics
or third-party data request. Clearing/reloading releases the view; no local
file can independently authenticate itself or grant Likely/trade permission.
Source links open only when chosen. The page has a restrictive same-origin
CSP and renders imported text without HTML interpretation.

Practice and user-entered observation journals use **new, separate browser
keys**. Old account keys are never read or changed. Corrupt backups are
preserved for export and mutations blocked; no silent reset. Safari storage
denial produces an explicit memory-only, exportable session. Practice reset
does not clear the observation journal.

## Journal scope and unfinished work

The journal is a browser-local observation tool, not a trusted prospective
prediction service. Capture time comes from the local clock. Its SHA-256
chain detects accidental modification; a browser owner can recompute it.
It therefore cannot establish genuine independence, source authenticity or
validated forecast performance. User-entered source/publication data is
unverified; no backdating field is offered for recording time.

Later comparisons calculate an observed same-reference gross change and a
separate SPY return only if both frozen baselines exist. The difference is
percentage points, not FX-neutral alpha. A missing baseline stays missing.
Verified session calendars, original quote availability, adjustments, costs
and requested horizon completion remain unknown, so entries stay
**unsettled**, with no forecast score or simulated trade profit assigned.

No live monitor is claimed. Bounded free-feed integration remains with #54;
source expansion remains with #40 and the existing data work. The unpublished
`dad/mat-cross-market-discovery` branch was neither accessed nor recreated;
cross-market findings explicitly show unavailable. EIA reconciliation and
private research/holdouts are untouched. No Windows SQLite lock occurred;
no speculative database-lock change is included.

## Tests and device review

```sh
python3 -m ci.offline_checks
python3 -m ci.run_browser --browser chromium
python3 -m ci.run_browser --browser webkit
```

Local results: **276 Python tests, 134 individual JavaScript tests, and all
30 offline commands passed**. The required browser catalog contains
**17 Chromium and 11 WebKit suites**, including ALPHA in both engines.
[PR #59 Checks](https://github.com/Facemankev/Oil-event-replay/pull/59/checks)
is the authoritative final-head result and provides fixture-only artifacts.
The first WebKit run passed all 11; Chromium initially caught a test that
asserted visibility before the hash-change event. It now waits for the
actual visible screen; no assertion or required suite was removed.
Local WebKit installation was blocked by the download-domain policy, so
real WebKit runs in the existing pinned official Playwright Actions image.

All existing suites remain required. ALPHA adds model/integration tests for
consent, balances, missing quotes, quote-pinned restore, frozen observations,
later losses, missing baselines, clock/look-ahead guards, hash changes,
deployment allowlisting, navigation, source links, both themes, responsive
layouts, private imports, no uploads, corrupt storage and Safari denial.
Browser tests exercise the exact sanitized bundle on desktop, iPhone/iPad
touch profiles, portrait and landscape. They use synthetic imports only.

[Synthetic iPad light screenshot](screenshots/ipad-light.png) and
[dark screenshot](screenshots/ipad-dark.png), captured from the exact public
bundle in Chromium touch emulation. Neither contains private imports or
observations. The canonical Gold × Desk CSS is reused unchanged; system
font fallbacks avoid third-party font requests.

Physical iPad/iPhone Safari testing is outstanding: open the public URL,
follow all four tabs, rotate, inspect both themes, practise buy/hold/sale,
cancel and confirm reset, export a backup, record an observation and return
later. Check native file-picker/download behaviour, private-browsing
persistence and touch/keyboard usability. Emulation is not physical testing.
