# PipePulse

District night-flow anomaly detection that turns water-network flow sensors into a
**crew dispatch queue ranked by expected water saved** — built for Smart
Infrastructure (Global Innovation League), deadline Dec 26, 2026 2:00am CT.

## Run it (no build step, no API keys, works offline)

- Open `index.html` directly from disk (`file://`), or serve the folder:
  `python3 -m http.server` then visit `http://localhost:8000`.
- Tests: `node --test` (11 tests).
- Recompute every headline metric: `node scripts/evaluate.js` → `data/metrics.json`.
- Rebuild the derived dataset from source: `python3 scripts/build_data.py`
  (downloads BattLeDIM flow files from Zenodo into `data/raw/`; raw files are not
  redistributed here).

## What it does

1. Per district inlet sensor, computes mean night flow 02:00–05:00 (the
   minimum-night-flow window, when legitimate demand is lowest).
2. Scores each night with a robust adaptive-baseline z: 3-night mean vs the median
   of the trailing 28 nights (excluding the last 2), scaled by MAD with a floor.
   The baseline adapts, so seasonal drift and slow background leakage do not trip
   it the way they trip a fixed threshold.
3. Alarms when the worst district's z ≥ 1.5, at most once per 10 nights
   (a crew-capacity constraint, not just a statistic).
4. Ranks alarms into a dispatch queue by expected water saved over a 14-day
   horizon: excess flow × 24 h × 14 d × ranking weight `z/(z+1.5)`. The weight is
   a ranking proxy, **not** a calibrated probability.

## Measured results (real labeled benchmark, held out)

Data: **BattLeDIM L-Town** (Zenodo DOI 10.5281/zenodo.4017659, CC BY 4.0) —
a simulated water network (782 junctions, 33 pressure + 3 flow sensors, 5-min
SCADA) with labeled leaks. It is a benchmark, **not** a live city feed; no live
city data is used or claimed anywhere in this project.

Protocol: detector configuration and the z ≥ 1.5 threshold were frozen on 2018
(maximum event-F1) and applied unchanged to held-out 2019. An alarm counts as a
detection if a labeled leak started 0–21 days before it (incipient leaks ramp
over weeks); each leak is matched at most once. Ground-truth labels are used
only by the evaluator, never by the detector.

| Year | Alarms | Detected | Precision | Recall | Precision@10 | Median delay |
|---|---:|---:|---:|---:|---:|---:|
| 2018 (train, threshold frozen here) | 12 | 10/14 leaks | 0.83 | 0.71 | 8/10 | 5 d |
| **2019 (held out)** | **16** | **12/19 leaks** | **0.75** | **0.63** | **9/10** | **4 d** |
| 2019 naive fixed threshold (135 m³/h, tuned on 2018) | 28 | 18/19 | 0.64 | 0.95 | 4/10 | 6.5 d |

The honest comparison is at fixed crew capacity: the top 10 of PipePulse's
ranked queue (ranked retrospectively over the year, as any queue audit is)
contains 9 real new leaks vs 4 for the naive threshold ranked by raw flow,
and it asks a
crew out 16 times a year instead of 28. The naive rule's higher recall is bought
with nearly double the dispatches, most of them chasing a rising baseline.

## What it does NOT do (exact-state claims)

- **No pinpoint localization.** PipePulse says "this district, this week, this
  much water" — not which pipe. Published BattLeDIM methods find roughly half
  the leaks by economic score; claiming pipe-level localization from two inlet
  flow sensors would be false, so we don't.
- **No live deployment.** No Houston (or any city) telemetry is connected.
  Houston figures in `writeup.md` are cited reported context, not measurements.
  The "Synthetic district demo" tab is a seeded simulator with invented
  districts and injected leaks, labeled as such; no claim rests on it.
- **Pressure sensors unused in this floor build** (33 available in BattLeDIM) —
  the main ceiling upgrade, along with per-district calibration.
- Expected-saved numbers are a ranking model (excess × horizon × weight), not
  measured savings; no leak was actually repaired by this software.
- Small, slow incipient leaks below ~7 m³/h excess are mostly missed
  (7 of 19 in 2019) — see `data/metrics.json` for the missed list.

## Files

- `index.html`, `styles.css`, `src/app.js` — static UI (queue, chart, metrics).
- `src/pipepulse.js` — pure detector/queue/evaluator module (browser + Node).
- `src/data.js` — derived nightly series + leak-start labels (generated).
- `data/nightly.csv`, `data/metrics.json` — derived data and recomputed metrics.
- `scripts/build_data.py`, `scripts/evaluate.js` — provenance + evaluation.
- `test/pipepulse.test.js` — `node --test` suite (11 tests, incl. metric regressions).
- `writeup.md` — Devpost draft mapped to the rubric.

## AI-use disclosure

Built with AI assistance (Muse, Anthropic) for code, evaluation harness, and
drafting, under the entrant's direction; every quantitative claim was checked by
running the included evaluation script and test suite against the downloaded
BattLeDIM data. Method lineage: the validate-against-ground-truth →
rank-under-capacity → brief-with-uncertainty pattern is shared with the entrant's
prior civtech work (TerraGauge / After Closure); all PipePulse code and text here
are a fresh in-window build.
