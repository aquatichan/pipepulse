# PipePulse: which night should the leak crew go looking?

**PipePulse turns three flow meters into a short list of nights worth a leak search.** On a simulated test year, 9 of its 12 crew visits came within a week of a new leak. Random dates with the same number of visits get about 5.

**Try it:** https://pipepulse-one.vercel.app
**Code:** https://github.com/aquatichan/pipepulse
**Track:** Infrastructure Monitoring & AI (also fits Water Resource Management). A transparent rule, not a machine-learned model.
**Status:** working prototype on a simulated town, tested on one simulated year. Not connected to any real water system.

## Results

- **9 of 12 visits** came within 7 days of a new leak. Only 131 of 10,000 random calendars did as well.
- **8 of the top 10 visits** found a new leak, and 3 of the top 4.
- **A median of 2 days** from a leak starting to the visit, for the leaks it found.
- **12 visits in the year**, against 33 for a fixed-level alarm.
- **3 flow meters** and none of the town's 33 pressure sensors.

## What it does

PipePulse reads how much water enters a town between 2 and 5 a.m. When that flow jumps compared with the week before, it calls for a crew visit. Here is what you can click:

1. **Overview.** The headline result for the simulated year 2019: 9 of 12 visits came within a week of a new leak. Random dates get about 5.
2. **Night by night.** Step through the year. On 28 January 2019 the flow is 35.7 cubic metres an hour above the week before. The line is 16, so a crew goes.
3. **Visit list.** Say how many visits you can make. Visits are ordered by the size of the jump. Checked after the year ended, 3 of the top 4 and 8 of the top 10 found a new leak.
4. **Simple alarm.** Compare crew visits and leaks found with an alarm at a fixed flow level.
5. **Test results.** Hide the answers, reveal them, then roll random dates yourself and compare.
6. **Misses.** Every missed leak and wasted visit, each with a reason.
7. **How it works** and **Crew sheet.** The rule, its limits and sources, and a one-page list you can print or download as CSV, JSON or text.

A guided tour walks through the seven pages.

## Inspiration

The world loses or never bills an estimated 126 billion cubic metres of utility water a year, counting leaks, theft and metering errors (Liemberger & Wyatt, 2019). Utilities already watch night flow for leaks (AL-Washali et al., 2019), and turning that clue into a decision is the hard part, because normal night use is hard to estimate (Tricarico et al., 2024).

Picture a crew lead at a small utility with only a few leak searches to spend. We designed for this person; we have not interviewed one. Each morning they ask: **is last night worth sending someone out?** PipePulse answers that, and shows the evidence behind the answer.

## How we built it

**Data:** BattLeDIM L-Town, a published simulated water network with labeled leaks (Vrachimis et al., 2020). PipePulse uses its 3 flow meters and none of its 33 pressure sensors.

**Rule:**

1. Night flow is the two supply meters minus the pump that carries water to another area.
2. The jump is the average of the last 3 nights minus the median of the 7 before them.
3. A jump of 16 cubic metres an hour or more sends a crew, then none for 10 nights.
4. Visits are ordered by estimated water at stake (jump × 24 hours × 14 days).

One written selection rule chose 3, 7 and 16 on 2018, and the same settings ran on 2019. The detector never reads the leak labels.

**App:** plain JavaScript and HTML canvas, running offline with no server or keys. Python prepares the data, and 42 automated tests recompute the claims.

## Evaluation

**Main measure:** how many new leaks get a visit within their first 7 days. Each leak counts once.

**Fair baseline:** random dates with the same number of visits and the same 10-night pause, drawn 10,000 times. A method that visits more often will find more leaks by chance, so the visit count has to match.

We also show a fixed-level alarm, set at 57 cubic metres an hour by the same 2018 selection rule.

| 2019, 19 new leaks | PipePulse | Fixed-level alarm |
|---|---:|---:|
| Crew visits | 12 | 33 |
| Leaks found in their first week | 9 | 15 |
| Leaks random dates find with that many visits | 5.0 | 14.7 |
| Random calendars that did at least as well | 131 of 10,000 | 5,811 of 10,000 |
| Visits that found a new leak | 75% | 45% |
| New leaks in the top 10 visits, ranked by jump | 8 | 6 |
| Median days from leak start to visit | 2 | 3 |

**What this means.** PipePulse's dates are clearly better than guessing on this year of data, and three visits in four found a new leak. The fixed alarm reaches more leaks only by going far more often: night flow was at or above its level on all 365 nights, so in effect it is a calendar, one visit every 11th night.

## Who benefits

A utility with meters but few crews could spend visits on nights with a reason behind them, and catching leaks sooner would save treated water and pumping energy. We have not measured either yet. The crew sheet gives them a one-page list to act on, and PipePulse sits beside existing reports and inspections. It reads area totals, not household data.

**To use it,** a utility needs meters on everything entering and leaving the area, about a year of night readings with known leak dates to choose settings, and its own random-date check before trusting it.

## Challenges we solved

- **Pumped water was hiding the signal.** Subtracting it raised the correlation between night flow and real leak flow from 0.86 to 0.95.
- **Our first score was too generous.** It counted a visit if a leak had started up to 21 days earlier, and random dates scored as well (12.2 against our 12 of 19, at 16 visits). We moved to a 7-day window, built a simpler jump rule and scored random guessing at the same effort.
- **We made the claims testable.** 42 automated tests recompute them, and a skeptical review by an AI agent led us to tighten the comparisons.

## What we learned

Score random guessing at the same effort, check what a baseline is really doing, and choose a strict scoring window.

## What's next

Next: a test on a second network and a new year with settings fixed in advance, a comparison with stronger flow-only methods such as CUSUM (Eliades & Polycarpou, 2012), pressure sensors to narrow down where to look, and a trial beside real crew records. None of these is built yet.

## Limits

- It says when to look, not where. One number covers the whole watched zone, and pipes past the pump (2 of the 19 leaks) are not watched.
- It reaches 9 of 19 new leaks in their first week. The fixed alarm reaches 15, with 33 visits.
- The result depends on the settings: averaging 1 or 2 nights instead of 3, a trigger of 15, a 4-night gap before the comparison week, or a 14-night pause each let 27% to 62% of random calendars do as well, against 1.3% as built.
- The edge is in the first week. With a 14 or 21 day window, random dates catch up.
- The test is one simulated network and one year. 2019 was not a fresh test: our first version had been scored on it, and we chose the one-week window afterwards. With pumped water left in, the new rule finds 6 of 19. Subtracting it did not by itself fix the first version (13 of 19 in 20 visits, random 14.4).
- The trigger of 16 fits this network only. Water at stake is an estimate, and nothing has been saved or repaired. A missed or false alert has a cost, so it should never replace inspections.
- Published methods on this town do a harder or different task and are not ranked against ours. Competition teams had to locate leaks within 300 metres but could report one any time it was still running; they detected 43% to 65% of 23 leaks with 1 to 7 false alarms (Vrachimis et al., 2022), and a later pressure-based method reports identifying every leak (Daniel et al., 2022).

## Attribution

Data and network model: BattLeDIM L-Town, Zenodo DOI 10.5281/zenodo.4017659, licensed CC BY 4.0.

Watching night flow for leaks is established practice, and subtracting pumped water is ordinary water accounting. We claim neither. Our part is the random-date check, the crew-limited visit list and the app around them. The pattern of validating, ranking and stating uncertainty comes from our earlier projects TerraGauge and After Closure. The code here was written for this event.

## AI tools

AI assistants wrote code, tests, design and drafts under our direction: Muse for the first build, and Anthropic's Claude for the rebuild, the polish and the review, including finding the pump error. A GPT-generated image served as early visual direction. The voice in the demo video is AI-generated with ElevenLabs.

## References

The demo video shows Figure 5 of AL-Washali et al. (2019), reference 5, under CC BY 4.0. It is data from a different network, one with an intermittent supply.

1. Vrachimis, S. G., et al. (2020). Dataset of BattLeDIM: Battle of the Leakage Detection and Isolation Methods. Zenodo. https://doi.org/10.5281/zenodo.4017659
2. Vrachimis, S. G., et al. (2022). Battle of the Leakage Detection and Isolation Methods. *J. Water Resour. Plan. Manage.*, 148(12), 04022068. https://doi.org/10.1061/(ASCE)WR.1943-5452.0001601 (open copy: https://zenodo.org/records/6641304)
3. Daniel, I., et al. (2022). A sequential pressure-based algorithm for data-driven leakage identification and model-based localization in water distribution networks. *J. Water Resour. Plan. Manage.*, 148(6), 04022025. https://doi.org/10.1061/(ASCE)WR.1943-5452.0001535
4. Eliades, D. G., & Polycarpou, M. M. (2012). Leakage fault detection in district metered areas of water distribution systems. *Journal of Hydroinformatics*, 14(4), 992–1005. https://doi.org/10.2166/hydro.2012.109
5. AL-Washali, T., et al. (2019). Modelling the leakage rate and reduction using minimum night flow analysis in an intermittent supply system. *Water*, 11(1), 48. https://doi.org/10.3390/w11010048
6. Tricarico, C., et al. (2024). Minimum night flow estimation in district metered areas. *Water*, 16(24), 3642. https://doi.org/10.3390/w16243642
7. Liemberger, R., & Wyatt, A. (2019). Quantifying the global non-revenue water problem. *Water Supply*, 19(3), 831–837. https://doi.org/10.2166/ws.2018.129
