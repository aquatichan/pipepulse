# PipePulse: which night should the leak crew go looking?

**Status:** working prototype on a simulated town, tested on one simulated year. Not connected to any real water system. It says *when* to look, not *where*.

**Try it:** https://pipepulse-one.vercel.app
**Code:** https://github.com/aquatichan/pipepulse
**Track:** Infrastructure Monitoring & AI (also fits Water Resource Management). A transparent rule, not a machine-learned model.

## Inspiration

The world loses or never bills an estimated 126 billion cubic metres of utility water a year, counting leaks, theft and metering errors (Liemberger & Wyatt, 2019). Utilities already watch night flow for leaks (AL-Washali et al., 2019), but it is a noisy clue, because normal night use is hard to estimate (Tricarico et al., 2024).

Picture a crew lead at a small utility with only a few leak searches to spend. We designed for this person; we have not interviewed one. Each morning they ask: **is last night worth sending someone out?** PipePulse answers that, and shows how far to trust the answer.

## What it does

PipePulse reads how much water enters a town between 2 and 5 a.m. When that flow jumps compared with the week before, it calls for a crew visit. Here is what you can click:

1. **Overview.** The headline result for the simulated year 2019: 9 of 12 visits came within a week of a new leak. Random dates get about 5.
2. **Night by night.** Step through the year. On 28 January 2019 the flow is 35.7 cubic metres an hour above the week before. The line is 16, so a crew goes.
3. **Visit list.** Say how many visits you can make. Visits are ordered by the size of the jump. Checked after the year ended, 3 of the top 4 and 8 of the top 10 found a new leak.
4. **Simple alarm.** Compare with an alarm at a fixed flow level, and see why it is not what it seems.
5. **Test results.** Hide the answers, reveal them, then roll random dates yourself.
6. **Misses.** All 10 leaks it missed and all 3 wasted visits, each with a reason.
7. **How it works** and **Crew sheet.** The rule, its limits and sources, and a one-page list you can print or download as CSV, JSON or text.

A guided tour walks through the seven pages.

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

**What this means in plain words.** PipePulse's dates are clearly better than guessing on this year of data. The fixed alarm finds more leaks, but only because it goes so often. Night flow was at or above its level on all 365 nights, so in effect it is a calendar: one visit every 11th night.

The price of fewer visits is coverage. PipePulse reaches 9 leaks in their first week, not 15.

**Next to published work.** In the BattLeDIM competition on this simulated town, six winning teams detected 43% to 65% of 23 leaks, with 1 to 7 false alarms (Vrachimis et al., 2022). We do not rank ourselves against them: they had to locate leaks within 300 metres (harder), but could report one any time it was still running (easier). A later pressure-based method reports identifying every leak in the dataset (Daniel et al., 2022), far stronger than PipePulse.

## Where it fails

- **It cannot say where.** No pipe, street or neighbourhood.
- **It misses 10 of 19 new leaks** in their first week.
- **It is sensitive to its settings.** Averaging 1 or 2 nights instead of 3, a trigger of 15, a 4-night gap before the comparison week, or a 14-night pause each let 27% to 62% of random calendars do as well, against 1.3% as built.
- **The edge is only in the first week.** Allow a hit to be 14 or 21 days late and random dates catch up.
- **Part of the town is unwatched.** Pipes past the pump hold 2 of the 19 leaks.
- **The test is small:** one simulated network, one year, 12 visits.
- **2019 was not a fresh test.** Our first version had been scored on it, and we chose the one-week window afterwards.
- **It does not transfer as is.** The trigger of 16 fits this network only.
- **Nothing has been saved or repaired.** Water at stake is an estimate.

## Who benefits, and who could be harmed

A utility with meters but few crews could spend visits on nights with a reason behind them, and catching leaks sooner would save treated water and pumping energy. We have measured neither.

The harm would come from trusting a quiet screen. A real leak could run longer, people served past the pump get no attention from this tool, and a false alarm uses up a visit another job needed. The crew sheet prints these limits, and PipePulse should sit beside existing reports and inspections, never replace them. It reads area totals, not household data.

**To use it,** a utility needs meters on everything entering and leaving the area, about a year of night readings with known leak dates to choose settings, and its own random-date check before trusting it.

## Challenges, and the mistake we found

Our first version found 12 of 19 leaks and looked like a success. Then we scored random dates at the same 16 visits. They averaged **12.2**. We were no better than luck.

The main reason was generous scoring: a visit counted if a leak had started up to 21 days earlier. We had also left pumped water in the signal. We moved to a 7-day window, built a simpler jump rule and subtracted the pumped water. Subtraction alone did not fix the first version (13 of 19 in 20 visits, random 14.4), though it raised the correlation with real leak flow from 0.86 to 0.95. With pumped water left in, tuning the new rule on 2018 finds only 6 of 19 on 2019.

A later skeptical review by an AI agent caught more overstatements: the "simple alarm" was really a timer, and our top-10 comparison ranked the two methods differently. We fixed both.

## What we learned

Score random guessing at the same effort, check that your baseline is a real one, and treat a generous scoring window with suspicion.

## What's next

Not built yet: a test on a second network and a new year with settings fixed in advance, a comparison with stronger flow-only methods such as CUSUM (Eliades & Polycarpou, 2012), pressure sensors to narrow down where to look, and a trial beside real crew records.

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
