/* What it gets wrong, with what the detector saw at the time. */
window.PipePages.missed = function (ctx) {
  const { D, M, U, P, store, go } = ctx;
  const r = M.run(D, '2019', 'step');
  const at = date => r.rows.findIndex(x => x.date >= date);
  const TYPE = { abrupt: 'sudden', incipient: 'slow-growing' };
  const entries = [
    ...r.result.missed.map(e => ({ kind: 'Missed leak', index: at(e.start), mark: at(e.start), date: e.start,
      name: `pipe ${e.id}, ${TYPE[e.type] || e.type}`, code: M.explainMiss(r, e).code, why: M.explainMiss(r, e).text })),
    ...r.result.falseAlarms.map(a => {
      const near = M.around(r, a);
      const parts = ['No new leak had started in the 7 days before.'];
      if (near.after) parts.push(`The next one, ${near.after.id}, started ${M.nights(near.after.days)} later.`);
      if (near.before) parts.push(`The last one before, ${near.before.id}, started ${M.nights(near.before.days)} earlier.`);
      return { kind: 'Wasted visit', index: a.index, mark: null, date: a.date, name: 'crew sent', why: parts.join(' ') };
    })
  ];
  const rows = D.years['2019'], leak = rows.map(x => x.leak);
  const corr = (a, b) => {
    const ma = P.mean(a), mb = P.mean(b);
    let s = 0, x = 0, y = 0;
    a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); x += (v - ma) ** 2; y += (b[i] - mb) ** 2; });
    return s / Math.sqrt(x * y);
  };
  const raw = corr(rows.map(x => x.p227 + x.p235), leak), net = corr(rows.map(x => x.net), leak);
  const old = P.extractAlarms(P.scoreNights(rows.map(x => ({ date: x.date, flows: { p227: x.p227, p235: x.p235 } }))));
  const oldHits = P.evaluateAlarms(old, r.events).tp;
  const oldChance = P.chanceTest(rows, r.events, old.length, oldHits, { window: 21 });

  const oldNet = P.extractAlarms(P.scoreNights(rows.map(x => ({ date: x.date, flows: { n: x.net } }))));
  const oldNetHits = P.evaluateAlarms(oldNet, r.events).tp;
  const oldNetChance = P.chanceTest(rows, r.events, oldNet.length, oldNetHits, { window: 21 });

  /* Open on the usual way to miss: a step that stayed under the line. */
  let root, pick = entries.findIndex(e => e.code === 'under'), pumped = false, t = 0;
  const el = s => U.$(root, s);

  function select(i) {
    pick = (i + entries.length) % entries.length;
    const e = entries[pick];
    U.$$(root, '[data-entry]').forEach(b => b.setAttribute('aria-current', String(+b.dataset.entry === pick)));
    el('[data-title]').textContent = `${e.kind}: ${e.name}, ${M.nice(e.date)}`;
    el('[data-why]').textContent = e.why;
    draw();
  }
  function drawFix() {
    window.PipeCharts.fix(el('.fix'), { rows, t, max: 300, cursor: null });
  }
  function draw() {
    const e = entries[pick];
    window.PipeTimeline.draw(el('.trace'), { rows: r.rows, series: r.series, alarms: r.alarms, mark: e.mark,
      from: Math.max(0, e.index - 21), to: Math.min(r.rows.length - 1, e.index + 21), cursor: e.mark === null ? e.index : null });
    drawFix();
  }
  function caption() {
    el('[data-fixcap]').textContent = pumped
      ? `With pumped water subtracted, night flow tracks real leak flow more closely: ${net.toFixed(2)}, up from ${raw.toFixed(2)} (correlation; 1 would be a perfect match).`
      : `Raw supply meters, 2019. How closely they track real leak flow: ${raw.toFixed(2)} (correlation; 1 would be a perfect match).`;
  }

  const list = kind => entries.map((e, i) => e.kind !== kind ? '' :
    `<li><button type="button" data-entry="${i}"><span>${M.nice(e.date)}</span><span>${e.name}</span></button></li>`).join('');

  return {
    title: 'Misses',
    html: `
      <h1>What it gets wrong: ${r.result.missed.length} leaks missed, ${r.result.falseAlarms.length} visits wasted.</h1>
      <p class="lede">Simulated 2019. A leak counts as missed if no crew visit came within 7 days of its start. Choose one to see why.</p>
      <div class="bench">
        <div class="scope">
          <h2 data-title></h2>
          <p class="why" data-why aria-live="polite"></p>
          <canvas class="trace" aria-hidden="true"></canvas>
          <p class="legend"><i class="sw water"></i>night flow <i class="sw band"></i>normal range <i class="sw leak"></i>jump needed, and leak start</p>
          <div class="actions">
            <button type="button" data-prev>Previous</button>
            <button type="button" data-next>Next</button>
            <button type="button" data-open>Open this night</button>
          </div>
        </div>
        <div class="cases">
          <h2>Missed leaks</h2><ol>${list('Missed leak')}</ol>
          <h2>Wasted visits</h2><ol>${list('Wasted visit')}</ol>
        </div>
      </div>

      <details><summary>Our first version was no better than random</summary>
      <p>It made ${old.length} visits and reached ${oldHits} of ${r.events.length} leaks within 21 days. Random dates at the same count averaged ${oldChance.mean.toFixed(1)}. It added the two supply meters but never subtracted the water pumped on to another area. Subtracting it is not enough by itself: the first version then made ${oldNet.length} visits and reached ${oldNetHits}, still no better than random (${oldNetChance.mean.toFixed(1)}). The result changed with a new jump rule and a 7-day window as well.</p>
      <button type="button" data-pump aria-pressed="false">Subtract the pumped water</button>
      <figure><h2>Removing pumped water brings night flow closer to leak flow</h2><canvas class="fix" aria-hidden="true"></canvas><figcaption data-fixcap aria-live="polite"></figcaption></figure>

      </details>

      <details><summary>What might catch these, none of it built</summary>
      <ul class="future">
        <li><b>Pressure sensors.</b> The benchmark has 33 and this build reads none. Published BattLeDIM work uses them with a hydraulic model to locate leaks (Marzola et al. 2022).</li>
        <li><b>A model of normal night use.</b> Legitimate night consumption is hard to estimate and this build does not try (Tricarico et al. 2024).</li>
        <li><b>Pressure dependence.</b> Leak flow changes with pressure, which is not modelled here (Marzola et al. 2021).</li>
        <li><b>Its own meter on the far zone.</b> Leaks past the pump need a separate balance.</li>
      </ul></details>`,
    init(node) {
      root = node;
      root.addEventListener('toggle', draw, true);
      el('[data-prev]').addEventListener('click', () => select(pick - 1));
      el('[data-next]').addEventListener('click', () => select(pick + 1));
      el('[data-open]').addEventListener('click', () => { store.set({ year: '2019', night: entries[pick].index }); go('operate'); });
      U.$$(root, '[data-entry]').forEach(b => b.addEventListener('click', () => select(+b.dataset.entry)));
      el('[data-pump]').addEventListener('click', () => {
        pumped = !pumped;
        el('[data-pump]').setAttribute('aria-pressed', String(pumped));
        caption();
        const goal = pumped ? 1 : 0, start = t;
        if (U.still()) { t = goal; return drawFix(); }
        let t0 = null;
        const tick = now => {
          t0 = t0 || now;
          const k = Math.min(1, (now - t0) / 700);
          if (goal !== (pumped ? 1 : 0)) return;
          t = start + (goal - start) * k; drawFix();
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      caption();
    },
    enter() { document.body.dataset.state = 'calm'; select(pick); },
    render() {},
    draw,
    key(e) {
      if (e.key === 'ArrowLeft') { select(pick - 1); return true; }
      if (e.key === 'ArrowRight') { select(pick + 1); return true; }
    }
  };
};
