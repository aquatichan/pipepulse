# PipePulse — Devpost writeup draft (Smart Infrastructure, GIL)

> Draft for Aaron's review/submit-yes. Every number below is either measured by
> `scripts/evaluate.js` on downloaded BattLeDIM data or labeled as cited context.

## Inspiration
Houston reportedly loses ~32 billion gallons a year to leaks, with ~1,600 active
leaks and 40–70 new ones a day against ~30 repairs a day (KPRC "DRAINED"
investigation, Mar 2025 — reported figures, not our measurement). Nationally,
19.5% of treated US drinking water is non-revenue water, >$6.4B/yr (Bluefield
Research, 2025). Crews are the bottleneck: the scarce resource is not sensors,
it's dispatches. So the question PipePulse answers is not "is there a leak
somewhere?" but "**which district should the next crew visit, and how much water
does that visit save?**"

## What it does
PipePulse watches district inlet flow during the minimum-night-flow window
(02:00–05:00), scores each night against an adaptive robust baseline
(trailing-28-night median, MAD-scaled), and raises a dispatch alarm when a
district's night flow breaks away from its own history. Alarms are ranked into
a crew queue by expected water saved over the next 14 days, with priority tiers
and the excess flow behind every rank — a brief a crew chief can act on, with
uncertainty stated, not hidden.

## How we built it
Vanilla JS static app (no build step, no API keys, runs offline from `file://`).
The detector is a pure, unit-tested module shared by the UI, the evaluator, and
the test suite, so the numbers on screen are the numbers the tests assert.
Validation data: **BattLeDIM L-Town** (Zenodo 10.5281/zenodo.4017659, CC BY 4.0),
the standard labeled leakage benchmark — 782 junctions, 5-minute SCADA, labeled
leak starts. We derived nightly 02:00–05:00 mean flow for the two district
inlet sensors (p227, p235) for 2018–2019; the build script re-downloads and
re-derives everything from source.

## Proof, not vibes (the part most entries skip)
Configuration and alarm threshold (robust z ≥ 1.5, 10-night cooldown = crew
capacity) were **frozen on 2018** and applied unchanged to **held-out 2019**:
- **16 dispatch alarms in a year; 12 were real new leaks (precision 0.75).**
- **12 of 19 labeled leaks detected (recall 0.63), median delay 4 days.**
- **Precision@10 in the ranked queue: 9/10** (queue ranked retrospectively
  over the year), vs 4/10 for a naive fixed night-flow threshold tuned the
  same way and ranked by raw flow — which also demands 28 dispatches a year
  instead of 16, because a fixed threshold chases a rising baseline.
An alarm counts as a detection only if a labeled leak started within the prior
21 days (incipient leaks ramp slowly); each leak matched once; labels never
touch the detector. `node scripts/evaluate.js` recomputes all of it.

## Challenges / honest limits
L-Town is a simulated network, not a live city — we say so on the first screen.
Two inlet sensors cannot pinpoint a pipe, and published BattLeDIM results find
roughly half the leaks by economic score, so PipePulse claims **detection +
dispatch ranking**, never localization. Small slow leaks (<~7 m³/h excess) are
mostly missed; the 33 unused pressure sensors are the obvious next signal.
Expected-saved is a transparent ranking model, not measured savings.

## Accomplishments
A validated, capacity-aware dispatch queue: measured lift over the naive
baseline at the exact operating point a real crew faces (limited dispatches),
with a frozen-threshold held-out protocol most student entries don't attempt —
plus a fully offline, reproducible artifact (11 passing tests, one-command
metric recomputation).

## What's next
Pressure-pattern features for district sub-localization; per-district
calibration and weekday/seasonal baselines; a Houston 311 "Water Leak" overlay
as a *reporting* layer (requests ≠ confirmed leaks, and Houston publishes no
district night-flow telemetry we could verify — so 311 would complement, never
replace, flow sensing); pilot framing for a single DMA with one inlet meter.

## Rubric map
- **Innovation (25):** reframes leak detection as capacity-constrained dispatch
  ranking by expected water saved — the decision crews actually make — instead
  of another smart-city dashboard or unvalidated sensor mockup.
- **Technical (25):** adaptive robust-baseline detector, frozen-threshold
  held-out evaluation on labeled benchmark data, precision@k at crew capacity,
  pure tested module, reproducible data pipeline.
- **Engineering Feasibility (20):** needs only district inlet flow meters
  utilities already install; runs offline on any laptop; 16 alarms/year is a
  workload a real crew can absorb; no exotic hardware.
- **Sustainability + Impact (20):** every week of earlier detection on a
  10 m³/h leak is ~1,700 m³ (~450k gal) not lost; ranked dispatch spends scarce
  repair capacity where the water is. (Arithmetic from the model, labeled as
  such — not measured savings.)
- **Presentation (10):** one-screen queue + chart + validation table, ground
  truth toggleable post-hoc, synthetic demo clearly fenced off from real data.

## AI-use disclosure
Built with AI assistance (Muse) for code, evaluation, and drafting under the
entrant's direction; all quantitative claims verified by running the included
evaluator/tests on the downloaded dataset. Method pattern shared with the
entrant's prior civtech projects (TerraGauge / After Closure); code and text
are a fresh in-window build. BattLeDIM data CC BY 4.0, cited above.
