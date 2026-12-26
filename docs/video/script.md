# PipePulse video script (2:12)

Play `pipepulse-run-through.mp4` and read over it. The grey dot shows the clicks,
so you do not need to click anything. "Screen" lists what must be visible when
you say the number.

| Time | Screen (and click) | Say |
|---|---|---|
| 0:00 | **Full-screen slide 1**, the problem (126 billion m³) | "Where is the water going? Pipes leak underground, out of sight, and a repair crew can't be everywhere. Worldwide, 126 billion cubic metres a year is lost or never billed." |
| 0:11 | Overview | "PipePulse tells a crew which days to go looking. On a simulated town, nine of its twelve visits came within a week of a new leak. Random dates get about five." |
| 0:21 | Night by night. Previous visit, then step forward to 28 Jan | "It reads the water flowing in from two to five in the morning, when people use very little. Watch the jump. On January 28th it's 35.7 cubic metres an hour above the week before. Sixteen is enough, so a crew goes." |
| 0:38 | Visit list. Click 4, then 10 | "A crew can only do so much. Pick how many visits you can make. With four, three found a leak. With ten, eight did." |
| 0:47 | Simple alarm. Click Simple alarm, scroll to the table | "Why not a simple alarm? Night flow never drops below its line, so it goes every eleventh night, whatever happens. Fifteen leaks in thirty-three visits. Random dates find about the same." |
| 1:00 | **Full-screen slide 2**, the random-date test (let it breathe) | "Our first version found twelve of nineteen leaks, and we were happy. Then we asked what random dates would score. Twelve point two. ... We were no better than luck." |
| 1:12 | Misses. Open the first version, click Subtract the pumped water | "We tightened the window to one week and built a simpler rule. We also took out water pumped to another area, so the signal tracks leaks better: 0.86 to 0.95." |
| 1:23 | Test results. Reveal the answers, then the histogram | "Now hide the answers and check. Eight of the top ten were real. And only 131 of ten thousand random calendars did as well as us." |
| 1:40 | **Full-screen slide 3**, published results redrawn | "Researchers have tested this same town. Their best teams found up to 65 percent of leaks, They had to locate each within 300 metres, but had longer to report it than our one week. So we don't rank ourselves against them." |
| 1:53 | How it works, What it cannot do | "The limits. It found nine of nineteen leaks in their first week. It can't say which pipe. And with one or two nights of smoothing instead of three, it's no better than random." |
| 2:04 | Crew sheet | "What it gives a crew is one page: when to look, and what it doesn't know." |

## Full-screen material

All three slides are in the recording already. They are also saved here as
`slide-1-problem.html`, `slide-2-random.html` and `slide-3-published.html`.
Slide 3 is our own chart redrawn from Table 4 of Vrachimis et al. (2022), with
the citation and the harder-task note on screen. No paper figure is copied.

If you want a zoom in your editor, punch in on the histogram at 1:32.

## Re-record

    PW=<path to playwright> node docs/video/record.js <output folder>
