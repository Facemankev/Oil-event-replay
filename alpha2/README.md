# ALPHA-2 — Current market research

A separate static entry point, based on ALPHA-1 (#59) without changing that
application or any existing price/account/research bytes. Open from the repo
root: `python3 -m http.server 8000`, then `http://localhost:8000/alpha2/`.

## What is operational

- Today: three short answers (event, potential ripple, next action), one visible
  market chain, optional individually expandable historical events; a real
  dated Brent/WTI chart and 1/5/10/30-observation changes; the chart includes both endpoints (five intervals means six prices).
- A 15 December 2026 editorial snapshot of the EIA 8 December oil report and
  9 December Federal Reserve decision. The EIA daily tables were sourced on
  15 December and published 9 December; their latest observations are 8 December.
  No current airline share price or current FX quote is provided.
- The price check requests the two exact public EIA history pages with a
  ten-second cutoff, no credential, proxy or access workaround. It only
  replaces the visible series on a validated non-regressing response.
  It runs on opening after the stated next release date and on button press.
  Direct retrieval was not operational in this runtime (HTTP 503 on an ordinary
  request and browser fetch failed); fallback is the dated snapshot, never fake
  prices. No automatic news collection or unattended service is deployed.
- The current oil card is Possible only if the latest observation date matches
  the event, the release is no more than eight calendar days old, and an absolute
  one-observation move reaches 5%. This deliberately transparent exploration
  threshold is not a validated model and does not establish a likelihood.
  Rates are No action because current matched prices and historical evidence
  are missing. No Likely claims.
- A watch records the current local time, fixed event/market/direction, requires
  a source URL and later baseline observation, then requires another observation
  at least the chosen review interval after baseline (default three calendar days). No result can be backfilled
  early. The calendar-day interval is a review convention, not an empirical
  reversal claim. Selected 2019 and 2022 examples show opposite subsequent oil
  paths; the 2019 airline share changes are contemporaneous reported moves.
- Paper-only manual entry of an observed USD instrument quote and its timestamp
  and source, $50 virtual starting cash, $1–$10 manual allocation, no default
  quote, consent, new later quote for close, gross USD profit/loss. USD avoids
  inventing FX. EIA spot references are not executable instruments; they can
  be watched but not used as automatically supplied fills. Manual quotes are
  user assertions and not independently verified. No shorting, leverage,
  real orders, broker connection, costs, corporate-action adjustments or
  automatically inferred exit. Review prompts appear when the review is due or a new linked short-term downward benchmark movement is observed. The underlying benchmark is not the instrument quote.
- Browser-local isolated journal; previous ALPHA keys untouched. No user
  quote data is sent to EIA, site server, GitHub or elsewhere. Export is a local
  JSON file, not a verified timestamp service. No trained/validated prediction
  or learning claim; the journal supplies future observations for later analysis.

## Action-first Today screen

The default view shows directional Possible ideas first: one observed move,
short paper action and a concise ripple label. The same descriptive evidence
gates still apply; ambiguous Watch, stale and No action ideas are in an
optional Other signals disclosure. Evidence remains per opportunity and
includes source, historical comparisons, individual expandable examples,
and optional price chart. Calendar elapsed time in the summary is calculated
from the actual observed start and end dates; the evidence states the
observation intervals used in the comparison. A due review remains above
opportunities. No changed rules, prices, data storage or execution permissions. The displayed movement percentage is labelled Recorded change, separate from the future hypothesis. Home has a Holdings shortcut with open count and virtual available cash. Confirmed paper entries and exits return to Home, collapse evidence, show confirmation, and update Holdings immediately; watch setup remains in Holdings and completed observations in Results.

## Ranking and revisit reminders

Possible price patterns are ordered by the Wilson lower score (z=1.96) of
historical outcomes exceeding the fixed 0.5% illustrative movement hurdle
in the suggested direction, with median absolute move and sample size
as tie breakers. Display the count and denominator, not a predicted chance.
The existing period agreement gate remains unchanged. This descriptive
ranking is not validated, probability-calibrated or adjusted for choosing
among multiple rules or unequal horizons. News events have no comparable
score and are labelled unranked. Mixed and stale ideas remain optional.

Home lists the next scheduled review and any due paper positions/watches.
A Calendar reminder button creates a local .ics file at the recorded
review time with a display alarm; it must be opened and saved by the user
in their own calendar, whose alert settings determine delivery. No
background push, notifications permission, server or external upload.
Only future open positions and baselined watches can export a reminder.

## Price-first historical movement ideas

The user's goal is ordinary actionable-scale changes as well as major events.
Fixed exploratory move thresholds/horizons (elapsed observation intervals):

| Lookback | Absolute trigger | Later horizon |
| --- | --- | --- |
| 1 | 1.5% | 3 |
| 5 | 1% | 5 |
| 20 | 4% | 10 |
| 30 | 6% | 10 |

The pinned public 2006–2026 EIA capture generates all 32 combinations
(two source markets, two target markets, four lookbacks, two signs).
Non-overlap covers the whole source/outcome window within each rule and
period, but overlapping rules are not independent. Cross-oil data shares
common observations; price association is not causation. Outcomes use
a one-observation delay and also show zero-delay sensitivity; historic
release clocks and vintage data are unavailable. Exclude nonpositive
price windows without altering the original observations. Historical
coverage stops 2026-11-06. The 0.5% move-size sensitivity is illustrative,
not an actual cost. Possible requires at least 20 cases, majority and
median direction agreement in two periods of at least 8 cases each, an
absolute combined median at least 0.5%, and consistent lag sensitivity.
Otherwise Watch, no directional suggestion. No Likely tier, no forward
validation, benchmark controls, multiplicity adjustment or estimated
trade returns. The dated Dec 8 reference yielded three Possible
directional hypotheses and four mixed Watch flags. Review reminders can
be selected in calendar days and are not historical observation horizons.
No short sale, default trade quote, real transaction or automatic sell.

Reproduce: `python alpha2/generate_movement_evidence.py --check` uses
the existing pinned public CSV captures and verifies their hashes.

## Source notes

Source: U.S. Energy Information Administration, daily spot history tables,
publication 9 December 2026, checked 15 December 2026. Public-domain government
data, see [reuse terms](https://www.eia.gov/about/copyrights_reuse.php).
[Brent](https://www.eia.gov/dnav/pet/hist/RBRTED.htm) and
[WTI](https://www.eia.gov/dnav/pet/hist/RWTCD.htm).
Only observed dates are entered, no holiday or other missing price filled in.
Historical spot examples are from the same EIA series, with independent
[2019 event context](https://www.eia.gov/todayinenergy/detail.php?id=42415),
[2019 AP market reporting](https://www.latimes.com/business/story/2019-09-16/stocks-falter-crude-oil-price-surge-rattles-the-market),
and [2022 event context](https://www.eia.gov/todayinenergy/detail.php?id=51498).
The contemporary AP percentages are individually reported facts, not a vendor
price series, benchmark-adjusted calculation or complete sample.

[EIA December oil-market review](https://www.eia.gov/outlooks/steo/marketreview/crude.php)
and [Federal Reserve 9 December statement](https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm?v=2).
The outlook descriptions are research hypotheses, not the publishers'
predictions or recommendations. Both historical examples are selected,
not mechanically matched or validated. No unpublished private cross-market
result or private vendor price archive is included.

## Tests and deployment

`node --test tests/alpha2.test.mjs` (12 passing local tests); `python tests/test_alpha2_movement.py` (1 passing reproducibility test).
`python tests/alpha2_browser_test.py --browser chromium` and
`--browser webkit` are registered in the existing required CI gate.
Local cloud browser inspected the Today layout and independently exercised
historical disclosure, failed feed fallback, a fixture-only watch/baseline
and manual paper entry/close showing a loss. Full local automated browser
run was blocked because the Chromium executable was missing in this executor.
GitHub CI supplies real engines; physical iPad Safari and final-head
CI results remain to verify.

The separate owner-only Site includes just the ten files in this directory
needed at runtime (HTML, CSS, JS) and no test journals/fixtures, keys or
restricted market data. The original Alpha 1 preview remains untouched.
