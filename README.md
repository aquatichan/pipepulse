# PipePulse

Tells a water crew **when to go looking for a leak**, from the night flow
entering a water network.

On 2019 of the BattLeDIM L-Town benchmark, with settings picked on 2018, **9 of
12 crew visits came within a week of a new leak. Random visit dates average 5.**
The network is simulated. It is not a live city feed.

**Live:** https://pipepulse-one.vercel.app

![Overview page](docs/screenshots/1-mission.png)

## Run it

No build step, no keys, works offline, opens from `file://`.

```sh
open index.html          # or: python3 -m http.server, then http://localhost:8000
node --test              # 42 tests
node scripts/evaluate.js # recompute every figure into data/metrics.json
```

`python3 scripts/build_data.py` rebuilds `src/lib/data.js` from Zenodo (about
25 MB downloaded into `data/raw/`, which is not committed).

## Pages

| Route | Page | Does |
|---|---|---|
| `#/mission` | Overview | The claim, three night rivers, two comparisons |
| `#/operate` | Night by night | Scrub nights, inspect the step, set crew capacity |
| `#/naive` | Simple alarm | Flip to a fixed flow level: 12 visits become 33 |
| `#/proof` | Test results | Hide and reveal the answers, scoreboard, random-date test |
| `#/missed` | Misses | 10 misses and 3 wasted visits, each with its reason; the first version |
| `#/method` | How it works | The rule, a step slider, data, limits, sources |
| `#/export` | Crew sheet | Print, CSV, JSON or text, caveats included |

Keys: `1` to `7` change page. Arrows and space drive the page you are on.
`#/operate?night=2019-01-28&cap=8` opens an exact state.

## Architecture

```
src/lib/data.js      generated from Zenodo by scripts/build_data.py
        |
src/lib/pipepulse.js detector, baseline, scoring, chance tests (pure)
        |                                  \
src/model.js         queue, capacity,       scripts/evaluate.js -> data/metrics.json
        |            miss reasons, sheet                          (test/ checks both)
src/store.js         one shared state, saved in this browser
        |
src/main.js          hash router, keys, judge tour
        |
src/pages/*.js       one module per page
src/components/*.js  rivers, timeline, charts, network drawing
src/styles/*.css     tokens, layout, pages, print
```

## Method

1. Night inflow = mean 02:00 to 05:00 of `p227 + p235 - PUMP_1`. The pump
   carries water on to a separate zone, so it is removed.
2. Step = mean of the last 3 nights minus the median of the 7 nights before.
3. Step of 16 m³/h or more: send a crew, then none for 10 nights.
4. Queue order = water at stake: step × 24 h × 14 days (an estimate).

The 3, 7 and 16 were chosen on 2018 by one rule in code (`selectStep`). The
fixed-level baseline, 57 m³/h, is chosen the same way (`selectFixed`). Tests
rerun both.

## Results, 2019

A hit is a labeled leak that started 0 to 7 days before a visit. Each leak counts once.

| Rule | Visits | Leaks reached (of 19) | Random dates, same count | Random calendars doing as well |
|---|---:|---:|---:|---:|
| PipePulse step-up | 12 | 9 | 5.0 | 131 of 10,000 |
| Fixed level 57 m³/h | 33 | 15 | 14.7 | 5,811 of 10,000 |

Night flow was at or above 57 m³/h on all 365 nights of 2019, so the fixed level
is in effect a calendar: one visit every 11th night. Ranked the same way as
PipePulse (by size of jump), 6 of its top 10 visits found a new leak, against 8.

Precision 0.75, recall 0.47, median 2 days from leak start to visit. Sliding the
12 real dates through every offset of the year does as well 14 times in 356.

## Limits

- **Modest evidence.** One year, one network, 12 visits.
- **Fragile settings.** Changing one of them (1 or 2 nights of smoothing, a
  trigger of 15, a 4-night gap, or a 14-night pause) lets 27% to 62% of random
  calendars do as well, against 1.3% as built (`sensitivity2019` in
  `data/metrics.json`).
- **First week only.** At 14 or 21 day windows, random dates catch up. The 7-day
  window was chosen after the first version had been scored on 2019, and with a
  10 or 14 day window the 2018 rule picks different settings.
- **Low recall.** 10 of 19 leaks had no visit within a week.
- **Ranking adds little.** 8 of the top 10 visits were real, against 9 of all 12.
- **No localization.** Three meters give one number for the monitored zone.
- **Blind zone.** Pipes past the pump are not watched; 2 of the 19 leaks are there.
- **2019 is not pristine.** The first version had been scored on it before the pump fix and the 7-day window.
- **Water at stake is not water saved.** Nothing was repaired.
- **Not transferable as is.** The 16 m³/h line is fitted to this network.

## What we got wrong first

The first version reported 16 alarms and 12 of 19 leaks within 21 days. Random
dates at the same count average 12.2, and a 21-day window covers most of the
year. It had also left the pumped water in the signal. Subtracting it alone does
not fix that version (13 of 19 in 20 visits, random 14.4): the change came with a
simpler jump rule and a 7-day window too. With the pumped water left in, tuning
the new rule on 2018 finds 6 of 19 on 2019 in 19 visits. The first version is kept
in `src/lib/pipepulse.js` (`scoreNights`) so anyone can reproduce the failure.

## Sources

Bibliographic records checked against Crossref and Zenodo on Dec 25, 2026. The
How it works page says what each one supports.

1. Vrachimis et al. (2020), BattLeDIM dataset. doi:10.5281/zenodo.4017659
2. Vrachimis et al. (2022), Battle of the Leakage Detection and Isolation Methods. doi:10.1061/(ASCE)WR.1943-5452.0001601
3. AL-Washali et al. (2019), minimum night flow analysis. doi:10.3390/w11010048
4. Tricarico et al. (2024), minimum night flow estimation. doi:10.3390/w16243642
5. Marzola, Alvisi & Franchini (2021), MNF and FAVAD. doi:10.3390/w13050643
6. Eliades & Polycarpou (2012), leakage fault detection. doi:10.2166/hydro.2012.109
7. Puust et al. (2010), leakage management review. doi:10.1080/15730621003610878
8. Chan, Chin & Zhong (2018), leakage detection review. doi:10.1109/ACCESS.2018.2885444
9. Liemberger & Wyatt (2019), non-revenue water. doi:10.2166/ws.2018.129
10. Marzola et al. (2022), pressure-based detection and localization. doi:10.1061/(ASCE)WR.1943-5452.0001503
11. Daniel et al. (2022), pressure-based identification and localization on L-Town. doi:10.1061/(ASCE)WR.1943-5452.0001535

## Data, credit and AI use

Data and network model: BattLeDIM L-Town, Zenodo DOI 10.5281/zenodo.4017659, CC BY 4.0.

AI assistants wrote code, tests, design and drafts under the entrant's direction:
Muse (first build), Anthropic's Claude (the rebuild, including finding the pump
error), and a GPT-generated image as early visual direction. The voice in the demo video
is AI-generated with ElevenLabs. Figures come from
`scripts/evaluate.js` and the test suite. The validate, rank, state-uncertainty
pattern is shared with the entrant's earlier projects TerraGauge and After
Closure; the code here was written for this event.
