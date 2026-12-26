# Design notes

The first five patterns were written down on Dec 25 before the interface was
built, from web search summaries (Mobbin needs a paid plan). The source pages
were not opened, so treat them as pointers. When the app became seven pages, the
same patterns were reassigned; no new research was done for that step.

| Pattern | Where it came from | What it is here |
|---|---|---|
| The data is the stage | Map-storytelling guides | Three night rivers: two supply meters, and what is left without the pumped water |
| The timeline is the scrubber | Awwwards "The Thread" | Drag the year; rivers, reference band and step move together |
| Guess, then reveal | NYT "You Draw It" | Proof hides the answers until asked |
| One number, its denominator, its rival | Brief | "9 of 12, random dates manage 5" |
| One square per visit | Unit charts | Counterfactual: 12 squares against 33 |
| A dispatch list with a limit | Brief | Crew capacity cuts the queue; the sheet prints it with its caveats |

## Color is a variable

| Hex | Means |
|---|---|
| `#0a1628` | stage, night in view is quiet |
| `#2a1208` | stage, night in view is over the line |
| `#3b8ff5` | metered flow |
| `#e8660f` | visit, visit line, or true leak (answer key) |
| `#5d708c` | not watched, or reference band |

## Honest drawing rules

- River thickness is the night's 02:00 to 05:00 mean, all on one scale.
- Three flow meters give one number for the monitored zone. No pipe is ever
  marked as the leak.
- The network drawing appears once, on Method, to show where the meters sit. Its
  layout is the benchmark's own file; flow direction and width are schematic.
- Every page says the benchmark is simulated.
