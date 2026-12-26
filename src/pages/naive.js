/* The counterfactual: the same year under a fixed flow level. */
window.PipePages.naive = function (ctx) {
  const { D, M, U, P } = ctx;
  const runs = { step: M.run(D, '2019', 'step'), fixed: M.run(D, '2019', 'fixed') };
  const rand = { step: M.chance(D, 'step'), fixed: M.chance(D, 'fixed') };
  const top = { step: M.topHits(runs.step, 10), fixed: M.topHits(runs.fixed, 10) };
  let root, canvas, rule = 'step';
  const el = s => U.$(root, s);

  const rows = [
    ['Crew visits in the year (fewer means less work)', k => runs[k].alarms.length],
    [`Leaks found, of ${runs.step.events.length} (more means fewer left running)`, k => runs[k].result.tp],
    ['Leaks random dates find with that many visits (luck alone)', k => rand[k].mean.toFixed(1)],
    ['Share of visits that found a new leak (precision; higher means fewer wasted trips)', k => `${runs[k].result.precision.toFixed(2)} (${runs[k].result.tp} of ${runs[k].alarms.length})`],
    ['Share of leaks found (recall; higher means fewer missed)', k => `${runs[k].result.recall.toFixed(2)} (${runs[k].result.tp} of ${runs[k].events.length})`],
    ['New leaks among the top 10 ranked visits (p@10)', k => `${top[k].hits} of ${top[k].k}`],
    ['Typical days from leak start to visit (median; lower is sooner)', k => runs[k].result.medianDelayDays]
  ];

  const body = list => list.map(([label, f]) => `<tr><th scope="row">${label}</th><td data-col="step">${f('step')}</td><td data-col="fixed">${f('fixed')}</td></tr>`).join('');

  function set(next) {
    rule = next;
    const r = runs[rule];
    U.press(root, 'rule', rule);
    el('[data-n]').textContent = r.alarms.length;
    el('[data-line]').textContent = rule === 'step'
      ? `PipePulse visits. ${r.result.tp} of them found a new leak (filled squares).`
      : `visits from the simple alarm, one whenever night flow reaches ${P.STEP.fixedM3h} m³/h. ${r.result.tp} found a new leak (filled squares).`;
    const squares = el('[data-squares]'), had = squares.children.length;
    squares.innerHTML = [...r.alarms].sort((a, b) => r.match.has(b.index) - r.match.has(a.index))
      .map((a, i) => `<i class="${r.match.has(a.index) ? 'hit' : ''}" style="--i:${Math.max(0, i - had)}"></i>`).join('');
    squares.setAttribute('aria-label', `${r.alarms.length} visits, ${r.result.tp} of them filled because they found a new leak`);
    el('[data-queue]').innerHTML = M.queue(r).slice(0, 5).map(q => `<li><span>${q.rank}</span><span>${M.nice(q.date)}</span><span>${
      `jump ${q.stepM3h >= 0 ? '+' : ''}${q.stepM3h.toFixed(1)} m³/h`}</span><span>${
      r.match.has(q.index) ? 'new leak' : 'no new leak'}</span></li>`).join('');
    U.$$(root, 'table').forEach(t => { t.dataset.active = rule; });
    draw();
  }
  function draw() {
    const r = runs[rule];
    window.PipeCharts.river(canvas, { rows: r.rows, day: 364, alarms: r.alarms, hits: new Set(r.match.keys()),
                                      events: r.events, key: true, max: 200, cursor: false });
  }

  return {
    title: 'Simple alarm',
    html: `
      <div class="pagehead">
        <h1>Why not use a simple alarm? It sends the crew far more often.</h1>
        <div class="seg" role="group" aria-label="Alarm method">
          <button type="button" data-rule="step">PipePulse (watches for jumps)</button>
          <button type="button" data-rule="fixed">Simple alarm (fixed level)</button>
        </div>
      </div>
      <p class="flood"><b data-n></b><span data-line></span></p>
      <div class="squares" data-squares role="img"></div>
      <p class="trade">Night flow was at or above ${P.STEP.fixedM3h} m³/h on ${runs.fixed.rows.filter(x => x.net >= P.STEP.fixedM3h).length} of ${runs.fixed.rows.length} nights, so this alarm is really a calendar: one visit every 11th night. Its extra finds come from going often, not from knowing when.</p>
      <div class="scroll"><table data-active="step">
        <thead><tr><th scope="col">2019</th><th scope="col" data-col="step">PipePulse</th><th scope="col" data-col="fixed">Simple alarm</th></tr></thead>
        <tbody>${body(rows.slice(0, 3))}</tbody>
      </table></div>
      <details><summary>More measures, the year chart and the top visits</summary>
      <div class="scroll"><table data-active="step"><thead><tr><th scope="col">2019</th><th scope="col" data-col="step">PipePulse</th><th scope="col" data-col="fixed">Simple alarm</th></tr></thead><tbody>${body(rows.slice(3))}</tbody></table></div>
      <p class="hint">Both methods had their settings chosen on 2018 in the same way, and both top lists are ranked by size of jump. A leak counts once, if it started 0 to 7 days before a visit.</p>
      <figure><h2>Night flow climbs as real leak flow climbs</h2><canvas class="year" aria-hidden="true"></canvas>
        <figcaption>2019, with the simulation's answers shown. Blue: night flow. Orange line: real leak flow. Orange ticks: leak starts. Triangles: crew visits, filled if they found a new leak.</figcaption></figure>
      <h2>Top five visits with this method</h2>
      <ol class="mini" data-queue></ol></details>`,
    init(node) {
      root = node; canvas = el('canvas.year');
      el('details').addEventListener('toggle', draw);
      U.$$(root, '[data-rule]').forEach(b => b.addEventListener('click', () => set(b.dataset.rule)));
    },
    enter() { document.body.dataset.state = 'calm'; set('step'); },
    render() {},
    draw,
    set,
    key(e) { if (e.key === ' ') { set(rule === 'step' ? 'fixed' : 'step'); return true; } }
  };
};
