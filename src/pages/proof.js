/* Answers hidden, then revealed; then the scoreboard and a way to test it against luck. */
window.PipePages.proof = function (ctx) {
  const { D, M, U, P, store, go } = ctx;
  const r = M.run(D, '2019', 'step'), fixed = M.run(D, '2019', 'fixed');
  const c = M.chance(D, 'step'), cf = M.chance(D, 'fixed');
  const n = r.alarms.length, delays = r.result.matches.map(m => m.delayDays);
  const perDay = Array.from({ length: P.STEP.matchWindowDays + 1 }, (_, d) => delays.filter(x => x === d).length);
  const random = P.rng(Date.now());
  let root, rolls = { picks: [], hits: new Set(), count: 0, best: 0 };
  const el = s => U.$(root, s);
  const pct = (a, b) => (100 * a / b).toFixed(1) + '%';

  function queue(s) {
    /* The reveal is about the test year whatever year Operations is showing. */
    const list = M.dispatch(r, s.capacity), top = M.topHits(r, s.capacity);
    const night = s.year === '2019' ? s.night : null;
    el('[data-caps]').innerHTML = M.capacities(n).map(k =>
      `<button type="button" data-cap="${k}" aria-pressed="${k === s.capacity}">${k === 'all' ? 'All ' + n : 'Top ' + k}</button>`).join('');
    el('[data-queue]').innerHTML = list.map((q, i) => {
      const m = r.match.get(q.index);
      const answer = !s.revealed ? 'answer hidden' : m ? `new leak on pipe ${m.event.id}, ${M.nights(m.delayDays)} earlier` : 'no new leak';
      return `<li class="${s.revealed ? (m ? 'real' : 'false') : ''}" style="--i:${i}"><button type="button" data-day="${q.index}" aria-current="${q.index === night}">
        <span>${q.rank}</span><span>${M.nice(q.date)}</span><span>jump +${q.stepM3h.toFixed(1)} m³/h</span><span>${answer}</span></button></li>`;
    }).join('');
    el('[data-score]').innerHTML = s.revealed
      ? `<b>${top.hits} of ${top.k}</b> found a new leak, checked after the year ended.`
      : `<b>? of ${top.k}</b> Decide what you would believe, then reveal.`;
    el('[data-reveal]').textContent = s.revealed ? 'Hide the answers' : 'Reveal the answers';
    el('[data-reveal]').setAttribute('aria-pressed', String(s.revealed));
  }
  function draw() {
    window.PipeCharts.strip(el('.strip'), { rows: r.rows, picks: rolls.picks, hits: rolls.hits, events: r.events });
    window.PipeCharts.hist(el('.hist'), { hist: c.hist, observed: c.hits, name: 'PipePulse' });
  }
  function roll() {
    rolls.picks = P.randomDispatch(r.rows, n, random);
    const e = P.evaluateAlarms(rolls.picks, r.events, P.STEP);
    rolls.hits = new Set(e.matches.map(m => m.alarm.date));
    rolls.count++; rolls.best = Math.max(rolls.best, e.tp);
    el('[data-rollresult]').textContent = `Try ${rolls.count}: random dates found ${e.tp}, PipePulse ${r.result.tp}. Best random so far: ${rolls.best}.`;
    draw();
  }

  const score = [
    ['Crew visits', n, fixed.alarms.length],
    ['Leaks found (higher is better)', `${r.result.tp} of ${r.events.length}`, `${fixed.result.tp} of ${fixed.events.length}`],
    ['Visits that found a new leak (precision)', r.result.precision.toFixed(2), fixed.result.precision.toFixed(2)],
    ['Share of leaks found (recall)', r.result.recall.toFixed(2), fixed.result.recall.toFixed(2)],
    ['Typical days until a visit (median delay)', r.result.medianDelayDays, fixed.result.medianDelayDays],
    ['Leaks random dates find (luck alone)', c.mean.toFixed(1), cf.mean.toFixed(1)],
    ['How often luck does as well (lower is better)', pct(c.atLeast, c.runs), pct(cf.atLeast, cf.runs)]
  ];
  const windows = [7, 14, 21].map(w => {
    const a = M.chance(D, 'step', w);
    return `<tr><th scope="row">${w} days before</th><td>${a.hits} of 19</td><td>${a.mean.toFixed(1)}</td></tr>`;
  }).join('');

  return {
    title: 'Test results',
    html: `
      <h1>Were the visits real? Hide the answers, then check.</h1>
      <p class="lede">Settings were chosen on 2018, then run on 2019. A visit is real if a leak started in the 7 days before it.</p>
      <div class="dispatchhead">
        <div class="seg" role="group" aria-label="How many visits to check" data-caps></div>
        <button type="button" class="primary" data-reveal aria-pressed="false">Reveal the answers</button>
      </div>
      <p class="score" data-score aria-live="polite"></p>
      <ol class="reveal" data-queue></ol>

      <p class="warn">Sensitive settings. Change one and the edge can vanish: averaging 1 or 2 nights instead of 3, a trigger of 15 instead of 16, a 4-night gap, or a 14-night pause between visits each let 27% to 62% of random calendars do as well.</p>

      <h2>Random dates rarely find ${r.result.tp} leaks</h2>
      <div class="split">
        <figure><canvas class="hist" role="img" aria-label="${U.num(c.atLeast)} of ${U.num(c.runs)} random calendars reached ${c.hits} or more leaks"></canvas>
          <figcaption>${U.num(c.atLeast)} of ${U.num(c.runs)} random calendars did as well (${pct(c.atLeast, c.runs)}). Bar height: how many random tries found that many leaks. Shifting PipePulse\'s own dates around the year, ${c.slide.atLeast} of ${c.slide.runs} shifts did as well (${pct(c.slide.atLeast, c.slide.runs)}).</figcaption></figure>
      </div>

      <details><summary>Roll random dates yourself</summary>
          <p>Try it: draw ${n} random dates, at least 10 nights apart. PipePulse found ${r.result.tp} leaks.</p>
          <button type="button" data-roll>Roll random dates</button>
          <p class="rollresult" data-rollresult aria-live="polite">No roll yet.</p>
          <canvas class="strip" aria-hidden="true"></canvas>
          <p class="hint">Top marks: your random visits. Lower marks: leak starts.</p>
      </details>

      <details><summary>Allow 2 or 3 weeks instead of 1, and luck catches up</summary>
      <div class="scroll"><table><thead><tr><th scope="col">Leak may have started up to</th><th scope="col">PipePulse, ${n} visits</th><th scope="col">Random dates</th></tr></thead><tbody>${windows}</tbody></table></div></details>

      <details><summary>Scoreboard and delays</summary>
      <h2>Scoreboard, 2019</h2>
      <div class="scroll"><table><thead><tr><th scope="col"></th><th scope="col">PipePulse</th><th scope="col">Simple alarm</th></tr></thead>
        <tbody>${score.map(([k, a, b]) => `<tr><th scope="row">${k}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">Caveat: 2019 is not a fresh test year, because our first version had already been scored on it.</p>

      <p class="hint">Ranking adds little: ${r.result.tp} of all ${n} visits were real, about the same share as the top of the list. The value is in choosing the nights. The highlighted row is the night selected in Night by night.</p>

      <h2>${perDay[2]} of the ${delays.length} leaks found were visited 2 days after they started</h2>
      <p class="hint">Bar height: number of leaks. Below each bar: days from leak start to crew visit.</p>
      <div class="delays" role="img" aria-label="${perDay.map((v, d) => `${v} hits at ${d} days`).join(', ')}">
        ${perDay.map((v, d) => `<div><span style="height:${v / Math.max(...perDay) * 90}px"></span><b>${v}</b><i>${d}d</i></div>`).join('')}
      </div>

      </details>

      <details><summary>Next to published work</summary>
      <h2>Next to published work</h2>
      <p class="prose">In the 2020 BattLeDIM competition on this same simulated town, the six winning teams detected 43% to 65% of 23 leaks in 2019, with 1 to 7 false alarms (<a href="https://zenodo.org/records/6641304" target="_blank" rel="noopener">Vrachimis et al., 2022</a>). Their task was harder on location: they had to point within 300 m of each leak, and were given pressure sensors as well as flow meters. It was looser on timing: a detection counted any time while the leak was still running, not only in its first week. PipePulse uses three flow meters and only says when to look. The scoring rules differ, so these numbers should not be ranked against ours.</p>

      </details>

      <details><summary>Recompute it yourself</summary>
      <pre><code>node scripts/evaluate.js
node --test</code></pre></details>`,
    init(node) {
      root = node;
      el('[data-reveal]').addEventListener('click', () => store.set({ revealed: !store.get().revealed }));
      el('[data-roll]').addEventListener('click', roll);
      root.addEventListener('toggle', draw, true);
      root.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.cap) {
          store.set({ capacity: b.dataset.cap === 'all' ? 'all' : +b.dataset.cap });
          el(`[data-cap="${b.dataset.cap}"]`).focus({ preventScroll: true });
        }
        if (b.dataset.day) { store.set({ year: '2019', night: +b.dataset.day }); go('operate'); }
      });
    },
    enter() { document.body.dataset.state = 'calm'; },
    render(s) { queue(s); draw(); },
    draw,
    key(e) { if (e.key === ' ') { store.set({ revealed: !store.get().revealed }); return true; } }
  };
};
