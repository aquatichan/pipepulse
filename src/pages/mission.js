/* The poster: what it does, for whom, and the number. */
window.PipePages.mission = function (ctx) {
  const { D, M, U, P, store, go } = ctx;
  const r = M.run(D, '2019', 'step'), fixed = M.run(D, '2019', 'fixed');
  const rand = M.chance(D, 'step'), randFixed = M.chance(D, 'fixed');
  const n = r.alarms.length, tp = r.result.tp, top = M.topHits(r, 10), topFixed = M.topHits(fixed, 10);
  let root, canvas, phase = 0;

  return {
    title: 'Overview',
    html: `
      <h1 class="anchor">PipePulse tells a water repair crew which days to go looking for a new leak.</h1>
      <p class="lede">It reads how much water flows into a town between 2 and 5 a.m., when people use very little. A sudden jump can mean a pipe has started leaking.</p>
      <p class="result">In a simulated year, <b>${tp} of ${n}</b> crew visits came within a week of a new leak. Picking the dates at random gets about ${rand.mean.toFixed(0)}.</p>
      <div class="actions">
        <button type="button" class="primary" data-tour>Start the guided tour</button>
        <a class="button" href="#/operate">Try it night by night</a>
      </div>
      <figure class="riversbox">
        <h2>Night water flow rose through 2019. Orange marks are the ${n} nights a crew is sent.</h2>
        <canvas class="rivers-hero" role="img" aria-label="Night water flow through 2019 at both supply meters, and what is left after removing pumped water, marked on the ${n} visit nights."></canvas>
        <figcaption>A thicker band means more water between 2 and 5 a.m., in cubic metres per hour (m³/h). The bottom band is what PipePulse watches: both supply meters minus the water pumped on to another area.</figcaption>
      </figure>
      <div class="contrast">
        <div><p class="vs"><b>${n}</b><span>visits, not ${fixed.alarms.length}</span></p><p>${Math.round(100 * r.result.precision)}% of PipePulse visits came within a week of a new leak, against ${Math.round(100 * fixed.result.precision)}% for a simple alarm set at ${P.STEP.fixedM3h} m³/h. Night flow never fell below that in 2019, so it goes off every 11th night. The trade: PipePulse finds fewer leaks, ${r.result.tp} of ${r.events.length} against ${fixed.result.tp}.</p></div>
        <div><p class="vs"><b>${top.hits}</b><span>of the top ${top.k} visits found a new leak</span></p><p>The simple alarm's top ${topFixed.k} found ${topFixed.hits}. Both lists were ranked the same way, by size of jump, after the year ended.</p></div>
      </div>
      <p class="hint">The evidence is modest: one simulated year. With 1 or 2 nights of smoothing instead of 3, it does no better than random dates. Some other small setting changes do the same.</p>`,
    init(el) {
      root = el; canvas = U.$(root, 'canvas');
      U.$(root, '[data-tour]').addEventListener('click', () => ctx.tour.start());
      canvas.addEventListener('click', e => {
        const i = Math.round((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth * (r.rows.length - 1));
        const near = r.alarms.reduce((a, b) => Math.abs(b.index - i) < Math.abs(a.index - i) ? b : a);
        store.set({ year: '2019', night: near.index }); go('operate');
      });
    },
    render() { this.draw(); },
    draw() { window.PipeRivers.draw(canvas, { rows: r.rows, alarms: r.alarms, cursor: null, meter: null, phase }); },
    frame(dt) { phase += dt * .25; this.draw(); }
  };
};
