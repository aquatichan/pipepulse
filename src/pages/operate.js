/* The product: scrub a year, see the step cross the line, spend a limited number of visits. */
window.PipePages.operate = function (ctx) {
  const { D, M, U, P, store, go } = ctx;
  let root, riversEl, timelineEl, phase = 0, playing = null;
  const el = s => U.$(root, s);
  const run = () => M.run(D, store.get().year, 'step');
  const METER = { net: 'watched inflow', p227: 'supply meter 1', p235: 'supply meter 2', pump: 'pump' };

  function setNight(i) { store.set({ night: i }); }
  function stop() {
    clearInterval(playing); playing = null;
    if (root) { el('[data-play]').textContent = 'Play the year'; el('[data-play]').setAttribute('aria-pressed', 'false'); }
  }
  function play(ms) {
    if (playing) return stop();
    if (store.get().night >= 364) setNight(0);
    el('[data-play]').textContent = 'Pause'; el('[data-play]').setAttribute('aria-pressed', 'true');
    playing = setInterval(() => {
      const i = store.get().night + 1;
      setNight(i);
      /* Stop on the night a visit fires, so it can be read. */
      if (i >= 364 || run().alarms.some(a => a.index === i)) stop();
    }, ms || (U.still() ? 160 : 55));
  }
  function jump(dir) {
    const i = store.get().night, list = run().alarms;
    const a = dir > 0 ? list.find(x => x.index > i) : [...list].reverse().find(x => x.index < i);
    if (a) { stop(); setNight(a.index); }
  }

  function inspector(s, r) {
    const n = M.night(r, s.night), row = r.rows[s.night], step = r.series[s.night];
    const line = P.STEP.tauM3h;
    const verdict = n.warmup ? 'Not enough history yet to judge this night.'
      : n.alarm ? `Send the crew. Night flow jumped ${step.excess.toFixed(1)} m³/h, and ${line} is enough.`
      : n.sentOn ? `No second visit. A crew went out on ${M.nice(n.sentOn)} and the gap is ${P.STEP.cooldownNights} nights.`
      : n.overLine ? 'Over the line.'
      : `No visit. The jump is ${step.excess.toFixed(1)} m³/h, under the ${line} needed.`;
    el('[data-date]').textContent = M.nice(row.date);
    const status = el('[data-status]');
    if (status.textContent !== verdict) status.textContent = verdict;
    status.classList.toggle('hot', !!n.alarm);
    const m = M.meterChange(r.rows, s.night, s.meter);
    const v = x => x.toFixed(1);
    const rows = [
      ['Supply meter 1', v(row.p227)], ['Supply meter 2', v(row.p235)], ['Minus water pumped onward', v(row.pump)],
      ['Watched night flow', v(row.net)],
      ['Average of last 3 nights', n.warmup ? '—' : v(step.value)],
      ['Typical night the week before', n.warmup ? '—' : v(step.baseline)],
      [`Jump (${line} sends a crew)`, n.warmup ? '—' : (step.excess > 0 ? '+' : '') + v(step.excess)]
    ];
    if (s.meter !== 'net') rows.push([`${METER[s.meter]} alone, its own jump`, m ? (m.change > 0 ? '+' : '') + v(m.change) : '—']);
    const list = x => x.map(([k, y]) => `<div><dt>${k}</dt><dd>${y}</dd></div>`).join('');
    el('[data-readings]').innerHTML = list(rows.slice(4, 7));
    el('[data-more]').innerHTML = list([...rows.slice(0, 4), ...rows.slice(7)]);
  }

  function queue(s, r) {
    const list = M.dispatch(r, s.capacity), top = M.topHits(r, s.capacity);
    const caps = M.capacities(r.alarms.length);
    el('[data-caps]').innerHTML = caps.map(k =>
      `<button type="button" data-cap="${k}" aria-pressed="${k === s.capacity}">${k === 'all' ? 'All ' + r.alarms.length : k}</button>`).join('');
    el('[data-claim]').textContent = `${top.hits} of these ${top.k} found a new leak (checked after ${s.year} ended${s.year === '2018' ? ', the year used to choose the settings' : ''}).`;
    const body = el('[data-queue]');
    const was = new Map([...body.children].map(li => [li.dataset.date, li.getBoundingClientRect().top]));
    body.innerHTML = list.map(q => `<li data-date="${q.date}"><button type="button" data-day="${q.index}" aria-current="${q.index === s.night}">
      <span>${q.rank}</span><span>${M.nice(q.date)}</span><span>jump +${q.stepM3h.toFixed(1)} m³/h</span>
      <span>${U.num(q.stakeM3)} m³ at stake</span></button></li>`).join('');
    if (!U.still() && body.animate) for (const li of body.children) {
      const old = was.get(li.dataset.date);
      if (old === undefined) li.animate([{ opacity: 0 }, { opacity: 1 }], 320);
      else if (old !== li.getBoundingClientRect().top)
        li.animate([{ transform: `translateY(${old - li.getBoundingClientRect().top}px)` }, { transform: 'none' }], 320);
    }
    const left = r.alarms.length - list.length;
    el('[data-left]').textContent = left ? `${left} more visits were called for, beyond what this crew can make.` : 'Every visit called for is in this list.';
  }

  return {
    title: 'Night by night',
    html: `
      <div class="pagehead">
        <h1>Move through the year and see when a crew is sent.</h1>
        <div class="seg" role="group" aria-label="Benchmark year">
          <button type="button" data-year="2019">2019, test year</button>
          <button type="button" data-year="2018">2018, used to choose settings</button>
        </div>
      </div>
      <p class="lede how">A crew is sent when night flow jumps ${P.STEP.tauM3h} m³/h (cubic metres per hour) above the week before.</p>
      <div class="bench">
        <div class="scope">
          <div class="scrub">
            <canvas class="timeline" aria-hidden="true"></canvas>
            <input type="range" min="0" max="364" step="1" aria-label="Night of the year">
          </div>
          <p class="legend"><i class="sw water"></i>night flow <i class="sw band"></i>normal range, no visit <i class="sw leak"></i>jump that sends a crew (▼)</p>
          <div class="actions">
            <button type="button" class="primary" data-play aria-pressed="false">Play the year</button>
            <button type="button" data-prev>Previous visit</button>
            <button type="button" data-next>Next visit</button>
          </div>
          <details data-meters><summary>Look at each meter</summary>
          <canvas class="rivers-mini" aria-hidden="true"></canvas>
          <div class="seg meters" role="group" aria-label="Meter to inspect">
            <button type="button" data-meter="net">Watched flow</button>
            <button type="button" data-meter="p227">Supply meter 1</button>
            <button type="button" data-meter="p235">Supply meter 2</button>
          </div>
          </details>
        </div>
        <div class="inspector">
          <p class="date" data-date></p>
          <p class="status" data-status aria-live="polite"></p>
          <dl data-readings></dl>
          <details><summary>All readings</summary><dl data-more></dl>
          <p class="hint">All flows are 2 to 5 a.m. averages in m³/h. Only the watched flow can send a crew. Drag across the chart to pick a night.</p></details>
        </div>
      </div>
      <div class="dispatchhead">
        <h2>Visit list: how many can your crew make?</h2>
        <div class="seg" role="group" aria-label="Crew capacity" data-caps></div>
      </div>
      <p class="claim" data-claim></p>
      <ol class="queue" data-queue aria-label="Visit list, most water at stake first"></ol>
      <details><summary>What "water at stake" means</summary>
      <p class="hint">What the jump would add up to if it ran for 14 days. It only sets the order. It is not water saved, and not the chance of a leak.</p>
      <p class="hint" data-left></p></details>`,
    init(node) {
      root = node; riversEl = el('.rivers-mini'); timelineEl = el('.timeline');
      const range = el('input[type=range]');
      range.addEventListener('input', () => { stop(); setNight(+range.value); });
      el('[data-play]').addEventListener('click', () => play());
      el('[data-prev]').addEventListener('click', () => jump(-1));
      el('[data-next]').addEventListener('click', () => jump(1));
      root.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.year && b.dataset.year !== store.get().year) {
          stop(); const year = b.dataset.year;
          store.set({ year, night: M.queue(M.run(D, year, 'step'))[0].index });
        }
        if (b.dataset.meter) store.set({ meter: b.dataset.meter });
        if (b.dataset.cap) {
          store.set({ capacity: b.dataset.cap === 'all' ? 'all' : +b.dataset.cap });
          el(`[data-cap="${b.dataset.cap}"]`).focus({ preventScroll: true });
        }
        if (b.dataset.day) { stop(); setNight(+b.dataset.day); el(`[data-day="${b.dataset.day}"]`).focus({ preventScroll: true }); }
      });
      el('[data-meters]').addEventListener('toggle', () => this.draw());
      riversEl.addEventListener('click', e => {
        const box = riversEl.getBoundingClientRect();
        store.set({ meter: riversEl.hitTest(e.clientY - box.top), night: Math.round((e.clientX - box.left) / box.width * 364) });
      });
    },
    render(s) {
      const r = run();
      document.body.dataset.state = M.night(r, s.night).overLine ? 'alarm' : 'calm';
      U.press(root, 'year', s.year); U.press(root, 'meter', s.meter);
      const range = el('input[type=range]');
      range.value = s.night;
      range.setAttribute('aria-valuetext', `${M.nice(r.rows[s.night].date)}, ${r.rows[s.night].net.toFixed(0)} cubic metres per hour`);
      el('[data-prev]').disabled = !r.alarms.some(a => a.index < s.night);
      el('[data-next]').disabled = !r.alarms.some(a => a.index > s.night);
      inspector(s, r); queue(s, r); this.draw();
    },
    draw() {
      const s = store.get(), r = run();
      window.PipeRivers.draw(riversEl, { rows: r.rows, alarms: r.alarms, cursor: s.night, meter: s.meter === 'net' ? null : s.meter, phase });
      window.PipeTimeline.draw(timelineEl, { rows: r.rows, series: r.series, alarms: r.alarms, cursor: s.night });
    },
    frame(dt) {
      phase += dt * .25;
      const s = store.get(), r = run();
      window.PipeRivers.draw(riversEl, { rows: r.rows, alarms: r.alarms, cursor: s.night, meter: s.meter === 'net' ? null : s.meter, phase });
    },
    leave: stop,
    play,
    key(e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        stop(); setNight(store.get().night + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 7 : 1)); return true;
      }
      if (e.key === ' ') { play(); return true; }
    }
  };
};
