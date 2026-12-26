# PipePulse: which night should the leak crew go looking?

**Status:** working prototype on a simulated town, tested on one simulated year. Not connected to any real water system. It says *when* to look, not *where*.

**Try it:** https://pipepulse-one.vercel.app
**Code:** https://github.com/aquatichan/pipepulse
**Track:** Infrastructure Monitoring & AI (also fits Water Resource Management). PipePulse uses a transparent rule on flow meter data, not a machine-learned model.

## Inspiration

Water utilities around the world lose or never bill an estimated 126 billion cubic metres a year (Liemberger & Wyatt, 2019). That figure covers leaks, theft, metering errors and unbilled use, so it is not all leakage. But buried leaks are part of it, and they can run unseen.

Utilities already watch water entering an area in the small hours, when few people are using it (AL-Washali et al., 2019). A rise at night is a clue. It is a noisy clue, because legitimate night use changes from day to day and is hard to estimate (Tricarico et al., 2024).

Now picture a crew lead at a small utility who can only spare a few leak searches. This is a user we designed for, not someone we interviewed. Each morning their question is simple: **is last night worth sending someone out, or should we save the visit?**

PipePulse is built to answer that question and to show how much the answer can be trusted.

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

**The data** is BattLeDIM L-Town, a published simulated water network with labeled leaks (Vrachimis et al., 2020). The simulation has 33 pressure sensors and 3 flow meters. PipePulse uses only the 3 flow meters.

**The rule** has four steps:

1. Night flow is the two supply meters minus the pump that carries water on to another area.
2. The jump is the average of the last 3 nights minus the median of the 7 nights before them.
3. A jump of 16 cubic metres an hour or more sends a crew. No second visit for 10 nights.
4. Visits are ordered by water at stake, estimated as jump × 24 hours × 14 days.

One written rule in the code chose the settings 3, 7 and 16 using 2018. The same settings were then run on 2019. The detector never reads the leak labels.

**The app** is plain JavaScript and HTML canvas. It runs offline in a browser with no server or keys. Python prepares the data, and 42 automated tests (Node's test runner) recompute the claims.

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

**Next to published work.** In the 2020 BattLeDIM competition on the same simulated town, the six winning teams detected 43% to 65% of 23 leaks, with 1 to 7 false alarms (Vrachimis et al., 2022). We do not rank ourselves against them. They had to locate each leak within 300 metres and had pressure sensors, which is harder. They could also report a leak any time it was still running, which is easier than our one-week rule. A later pressure-based method reports identifying every leak in this dataset and locating them within 374 metres (Daniel et al., 2022). That is far stronger than PipePulse at finding leaks.

## Where it fails

- **It misses most of what matters for location.** It cannot say which pipe, street or neighbourhood.
- **It misses 10 of 19 new leaks** in their first week.
- **It is sensitive to its settings.** With 1 or 2 nights of averaging instead of 3, a trigger of 15, a 4-night gap before the comparison week, or a 14-night pause, 27% to 62% of random calendars do as well. As built, it is 1.3%.
- **The edge is only in the first week.** If a hit can be 14 or 21 days late, random dates catch up.
- **Part of the town is unwatched.** Pipes past the pump are left out, and 2 of the 19 leaks are there.
- **The test is small.** One simulated network, one scored year, 12 visits.
- **2019 was not a fresh test.** Our first version had already been scored on it, and we chose the one-week window after that.
- **The trigger does not transfer.** 16 cubic metres an hour fits this network only.
- **Water at stake is an estimate.** No water has been saved and nothing has been repaired.

## Who benefits, and who could be harmed

**Who could benefit:** a utility with meters but few crews could spend visits on nights with a reason behind them. Catching leaks sooner would save treated water and the energy used to pump it. We have not measured either.

**Who could be harmed:** if a team treated a quiet screen as "no leaks", a real leak could run longer. People served past the pump would get no attention from this tool at all. A false alarm also costs a crew a visit another job needed. That is why the crew sheet prints its limits next to the list, and why PipePulse should sit beside existing leak reports and inspections, never replace them.

PipePulse uses area-wide flow totals. It has no household data.

## What a utility would need

- A flow meter on every pipe feeding the area and every pipe or pump leaving it.
- About a year of night readings with dates of known leaks, to choose its own settings.
- The 9 previous nights for each new decision.
- A random-date comparison on its own records before trusting it with a crew.

## Challenges, and the mistake we found

Our first version found 12 of 19 leaks, and it looked like a success. Then we scored random dates the same way. At the same 16 visits they averaged **12.2**. We were no better than luck.

The main reason was generous scoring: a visit counted if a leak had started up to 21 days earlier, so almost any date was a hit. We had also left pumped water in the signal. We moved to a 7-day window, built a simpler jump rule and subtracted the pumped water.

Subtracting the water did not fix the first version by itself (13 of 19 in 20 visits, random 14.4). It does make night flow track real leak flow better, with correlation rising from 0.86 to 0.95. With the pumped water left in, tuning the new rule on 2018 finds only 6 of 19 on 2019.

A later skeptical review by an AI agent caught more overstatements: the "simple alarm" was really a timer, our top-10 comparison ranked the two methods differently, and we had called the published task harder without saying where it was easier. We fixed each one.

## What we learned

- Always score random guessing at the same effort. It changed our whole project.
- A generous scoring window can make anything look good.
- A baseline has to be checked too. Ours was weaker than we thought.
- Saying what a tool cannot do is part of the tool.

## What's next

None of this is built yet.

- Test on a new year and a second network, with settings fixed in advance.
- Compare against stronger flow-only methods, such as CUSUM detection (Eliades & Polycarpou, 2012).
- Add the pressure sensors to narrow down where to look.
- Meter the far side of the pump separately.
- Try it beside real crew records before anyone relies on it.

## Attribution

Data and network model: BattLeDIM L-Town, Zenodo DOI 10.5281/zenodo.4017659, licensed CC BY 4.0.

Watching night flow for leaks is established practice, and subtracting pumped water is ordinary water accounting. We claim neither. Our part is the random-date check, the crew-limited visit list and the app around them. The pattern of validating, ranking and stating uncertainty comes from our earlier projects TerraGauge and After Closure. The code here was written for this event.

## AI tools

AI assistants wrote code, tests, design and drafts under our direction: Muse for the first build, and Anthropic's Claude for the rebuild, the polish and the review, including finding the pump error. A GPT-generated image served as early visual direction.

## References

1. Vrachimis, S. G., et al. (2020). Dataset of BattLeDIM: Battle of the Leakage Detection and Isolation Methods. Zenodo. https://doi.org/10.5281/zenodo.4017659
2. Vrachimis, S. G., et al. (2022). Battle of the Leakage Detection and Isolation Methods. *Journal of Water Resources Planning and Management*, 148(12), 04022068. https://doi.org/10.1061/(ASCE)WR.1943-5452.0001601 (open copy: https://zenodo.org/records/6641304)
3. Daniel, I., et al. (2022). A sequential pressure-based algorithm for data-driven leakage identification and model-based localization in water distribution networks. *Journal of Water Resources Planning and Management*, 148(6), 04022025. https://doi.org/10.1061/(ASCE)WR.1943-5452.0001535
4. Eliades, D. G., & Polycarpou, M. M. (2012). Leakage fault detection in district metered areas of water distribution systems. *Journal of Hydroinformatics*, 14(4), 992–1005. https://doi.org/10.2166/hydro.2012.109
5. AL-Washali, T., et al. (2019). Modelling the leakage rate and reduction using minimum night flow analysis in an intermittent supply system. *Water*, 11(1), 48. https://doi.org/10.3390/w11010048
6. Tricarico, C., et al. (2024). Minimum night flow estimation in district metered areas. *Water*, 16(24), 3642. https://doi.org/10.3390/w16243642
7. Liemberger, R., & Wyatt, A. (2019). Quantifying the global non-revenue water problem. *Water Supply*, 19(3), 831–837. https://doi.org/10.2166/ws.2018.129
