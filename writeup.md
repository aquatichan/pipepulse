# PipePulse: when to send the leak crew

**Track:** Infrastructure Monitoring & AI (also fits Water Resource Management).
No machine-learned model is used; this is data analytics on flow meters.

**PipePulse tells a water repair crew which days to go looking for a new leak.**
On a simulated town, 9 of its 12 visits in 2019 came within a week of a new
leak. Picking dates at random gets about 5.

**Try it:** https://pipepulse-one.vercel.app  
**Code:** https://github.com/aquatichan/pipepulse

## The problem

Treated water leaks from buried pipes, and a crew cannot be everywhere. Each
morning someone has to decide whether last night's flow is worth a visit. The
global volume of non-revenue water (leaks, theft, metering errors and unbilled
use together) is estimated at 126 billion m³ a year (Liemberger & Wyatt, 2019),
roughly 50 million Olympic pools by our conversion. That is context, not water
PipePulse has saved.

## What it does

It reads the water entering an area between 02:00 and 05:00, when people use the
least. When that flow jumps against the week before, it calls for a crew visit.
Visits are ordered by water at stake, cut to what the crew can make, and printed
as a sheet with its limits on it.

## Innovation and creativity

Watching night flow for leaks is established practice (Eliades & Polycarpou,
2012; AL-Washali et al., 2019), and subtracting pumped water is ordinary water
accounting. We claim neither. What we add:

- **Every result is compared with random dates.** That test showed our first
  version was no better than luck.
- **The output is a crew-limited visit list**, not an alarm feed.

## Technical implementation

Night flow is two supply meters minus the pump meter. A crew is sent when the
average of the last 3 nights is at least 16 m³/h above the median of the 7
nights before, then not again for 10 nights. One written rule chose 3, 7 and 16
on 2018; the same settings then ran on 2019. The detector never reads the leak
labels. 42 automated tests recompute the claims.

| 2019, 19 new leaks | PipePulse | Fixed-level alarm |
|---|---:|---:|
| Crew visits | 12 | 33 |
| Visits within a week of a new leak | 75% | 45% |
| Leaks found | 9 | 15 |
| Leaks random dates find, same visit count | 5.0 | 14.7 |
| New leaks in the top 10, both ranked by jump after the year | 8 | 6 |
| Median days from leak start to visit | 2 | 3 |

131 of 10,000 random calendars did as well as PipePulse.

The fixed level is 57 m³/h, and night flow was at or above it on all 365 nights
of 2019. That alarm is in effect a calendar, one visit every 11th night.

**Next to published work.** In the 2020 BattLeDIM competition on the same
simulated town, the six winning teams detected 43% to 65% of 23 leaks (19 new in
2019 and 4 carried over), with 1 to 7 false alarms (Vrachimis et al., 2022).
Their task was harder on location: they had to point within 300 m of each leak,
and were given pressure sensors as well as flow meters. It was looser on timing:
a detection counted any time while the leak was still running. Scored that loose
way on the 19 new leaks, our 12 visits reach 12 and random dates average 11.6,
so the timing rules are not comparable and we do not rank against them. A later
pressure-based method reports identifying every leak in this benchmark (Daniel
et al., 2022).

## Engineering feasibility

A utility would need:

- a flow meter on every pipe feeding the area and every pipe or pump leaving it;
- about a year of night readings with dates of known leaks, to choose its own
  settings, then the 9 previous nights for each new decision;
- its own trigger level (16 m³/h fits only this network);
- a random-date comparison on its own records before trusting it.

It is plain JavaScript that runs offline in a browser, with no server or keys.
**The main risk:** the result depends on its settings. Changing one of them
(1 or 2 nights of smoothing, a trigger of 15, a 4-night gap, or a 14-night pause)
lets 27% to 62% of random calendars do as well, against 1.3% as built.

## Sustainability and societal impact

For a utility manager: 12 visits instead of 33, with 75% of them near a new leak
against 45%. The cost of that restraint is coverage: 9 leaks found in their
first week against 15. No water has been saved and nothing was repaired.

## Limits

- One simulated network and one scored year. The evidence is modest.
- It misses 10 of 19 new leaks in their first week.
- At 14 or 21 days, random dates catch up. The 7-day window was chosen after the
  first version had been scored on 2019, and a 14-day window would have made the
  2018 rule pick different settings.
- It does not say which pipe, and does not watch the area past the pump.
- 2019 had been scored by the first version, so it is not a fresh test year.
- Water at stake is an estimate (jump × 24 h × 14 days), not water saved.

## The mistake we found and fixed

Our first version found 12 of 19 leaks. Random dates at the same count averaged
12.2: a 21-day window made almost any date a hit. We switched to a 7-day window
and a simpler jump rule, and subtracted the pumped water we had left in. The
subtraction alone does not fix the first version (13 of 19, random 14.4). It does
make night flow track real leak flow more closely (correlation 0.95, up from
0.86), and with the pumped water left in, tuning the new rule on 2018 finds only
6 of 19 on 2019.

## Built with

JavaScript, HTML canvas, Node's test runner, Python for data preparation.

## Credits and AI use

Data and network model: BattLeDIM L-Town, Zenodo DOI 10.5281/zenodo.4017659,
CC BY 4.0 (Vrachimis et al., 2020). AI assistants wrote code, tests, design and
drafts under my direction: Muse for the first build, Anthropic's Claude for the
rebuild (including finding the pump error) and this polish, and a GPT-generated
image as early visual direction. The validate, rank, state-uncertainty pattern
comes from my earlier projects TerraGauge and After Closure; the code here was
written for this event.

## References

- Eliades & Polycarpou (2012), doi:10.2166/hydro.2012.109
- AL-Washali et al. (2019), doi:10.3390/w11010048
- Vrachimis et al. (2022), Battle of the Leakage Detection and Isolation Methods, https://zenodo.org/records/6641304
- Daniel et al. (2022), pressure-based leak identification on L-Town, doi:10.1061/(ASCE)WR.1943-5452.0001535
- Liemberger & Wyatt (2019), doi:10.2166/ws.2018.129
