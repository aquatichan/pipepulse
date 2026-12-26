/* How it works, what it runs on, what each source supports. */
window.PipePages.method = function (ctx) {
  const { D, M, U, P, store } = ctx;
  let root, map, offset = null, phase = 0;
  const el = s => U.$(root, s);

  const SOURCES = [
    ['Vrachimis, S. G., et al. (2020). Dataset of BattLeDIM: Battle of the Leakage Detection and Isolation Methods. Zenodo.', '10.5281/zenodo.4017659', 'The data, the network model and the CC BY 4.0 license.'],
    ['Vrachimis, S. G., et al. (2022). Battle of the Leakage Detection and Isolation Methods. J. Water Resour. Plan. Manage. 148(12), 04022068.', '10.1061/(ASCE)WR.1943-5452.0001601', 'L-Town is a simulated system with a historical year (2018) and an evaluation year (2019). Detecting a leak and locating it are separate problems.'],
    ['AL-Washali, T., et al. (2019). Modelling the leakage rate and reduction using minimum night flow analysis in an intermittent supply system. Water 11(1), 48.', '10.3390/w11010048', 'Minimum night flow is a standard way to assess leakage in a metered area. Their system has intermittent supply, unlike this one.'],
    ['Tricarico, C., et al. (2024). Minimum night flow estimation in district metered areas. Water 16(24), 3642.', '10.3390/w16243642', 'Legitimate night use is random and hard to estimate, so night-flow estimates carry that uncertainty.'],
    ['Marzola, I., Alvisi, S., & Franchini, M. (2021). Analysis of MNF and FAVAD model for leakage characterization by exploiting smart-metered data. Water 13(5), 643.', '10.3390/w13050643', 'Assumed legitimate-use values can be far off, and leakage depends on pressure. This build models neither.'],
    ['Eliades, D. G., & Polycarpou, M. M. (2012). Leakage fault detection in district metered areas of water distribution systems. J. Hydroinformatics 14(4), 992–1005.', '10.2166/hydro.2012.109', 'Detecting leaks from the inflow signal is established. This is a simpler rule, not a new idea about watching inflow.'],
    ['Puust, R., et al. (2010). A review of methods for leakage management in pipe networks. Urban Water Journal 7(1), 25–45.', '10.1080/15730621003610878', 'Where this sits: detection and prioritization, not assessment or control.'],
    ['Chan, T. K., Chin, C. S., & Zhong, X. (2018). Review of current technologies and proposed intelligent methodologies for water distributed network leakage detection. IEEE Access 6, 78846–78867.', '10.1109/ACCESS.2018.2885444', 'Software on permanent meters is one approach, acoustic pinpointing another. A visit is where pinpointing would start.'],
    ['Daniel, I., et al. (2022). A sequential pressure-based algorithm for data-driven leakage identification and model-based localization in water distribution networks. J. Water Resour. Plan. Manage. 148(6), 04022025.', '10.1061/(ASCE)WR.1943-5452.0001535', 'Stronger published result on this same benchmark: using pressure sensors and a hydraulic model, its authors report identifying all leaks and locating them within 374 m.'],
    ['Liemberger, R., & Wyatt, A. (2019). Quantifying the global non-revenue water problem. Water Supply 19(3), 831–837.', '10.2166/ws.2018.129', 'Why it matters: about 126 billion m³ a year of non-revenue water worldwide (roughly 50 million Olympic pools, our conversion), which includes leaks, apparent losses and unbilled use. Not a PipePulse saving.'],
    ['Marzola, I., et al. (2022). Leakage detection and localization in a water distribution network through comparison of observed and simulated pressure data. J. Water Resour. Plan. Manage. 148(1), 04021096.', '10.1061/(ASCE)WR.1943-5452.0001503', 'Published BattLeDIM work locates leaks with pressure and a hydraulic model. PipePulse gives up location to work from flow meters only: a different job, not a better score.']
  ];
  const LIMITS = [
    'It does not say which pipe. Three flow meters give one number for the whole monitored zone.',
    'Pipes past the pump are not watched. 2 of the 19 leaks in 2019 are there.',
    'It reached 9 of 19 leaks within a week.',
    'With 1 or 2 nights of smoothing instead of 3, it is no better than random dates.',
    'A trigger of 15, a 4-night gap or a 14-night pause also lose most of the edge over random dates.',
    'At 14 or 21 days, random dates catch up. The edge is in the first week.',
    'One simulated network and one scored year. The evidence is modest.',
    '2019 had been scored by the first version, so it is not pristine.',
    'Water at stake is an estimate, not water saved. Nothing was repaired.',
    'The 16 m³/h trigger fits this network. Another network needs its own.'
  ];

  /* offset null means: the night's real 3-night mean. */
  function step() {
    const s = store.get(), r = M.run(D, s.year, 'step');
    const night = Math.max(P.FIRST_NIGHT, s.night), x = r.series[night];
    const excess = offset === null ? x.excess : offset;
    const range = el('input[type=range]');
    range.value = Math.round(excess);
    range.setAttribute('aria-valuetext', `jump of ${excess.toFixed(1)} cubic metres per hour`);
    const fires = excess >= P.STEP.tauM3h;
    el('[data-night]').textContent = `${M.nice(r.rows[night].date)}${s.night < P.FIRST_NIGHT ? ' (first night with a full week behind it)' : ''}`;
    el('[data-math]').innerHTML = `Last 3 nights <b>${(x.baseline + excess).toFixed(1)}</b> minus week before <b>${x.baseline.toFixed(1)}</b> = jump <b>${excess.toFixed(1)}</b> m³/h`;
    const n = M.night(r, night);
    el('[data-verdict]').textContent = !fires ? `Under the line of ${P.STEP.tauM3h}. No visit.`
      : offset === null && n.sentOn ? `Over the line, but a crew went out on ${M.nice(n.sentOn)}. No second visit for ${P.STEP.cooldownNights} nights: crews are limited.`
      : `Over the line. A visit, with ${U.num(excess * 24 * P.STEP.horizonDays)} m³ at stake over 14 days.`;
    el('[data-verdict]').classList.toggle('hot', fires);
    el('[data-real]').disabled = offset === null;
  }
  function draw() {
    const s = store.get(), r = M.run(D, s.year, 'step');
    map.resize(); paint(r.rows[s.night].net);
  }
  function paint(flow) {
    const css = getComputedStyle(document.body);
    map.draw({ flow, phase, ink: css.getPropertyValue('--ink').trim(), bg: css.getPropertyValue('--bg').trim() });
  }

  /* A schematic day of demand. Only the highlighted window is a claim. */
  const curve = 'M0 78 C30 92 50 100 90 104 C130 108 150 108 180 100 C210 80 225 30 260 24 C300 18 330 58 380 60 C430 62 450 48 490 52 C530 56 550 24 590 30 C630 38 660 62 720 76';

  return {
    title: 'How it works',
    html: `
      <h1>Watch the quiet hours, compare with last week.</h1>
      <figure class="clockfig">
        <svg viewBox="0 0 720 150" role="img" aria-label="Schematic daily water demand with the 02:00 to 05:00 window highlighted, the lowest part of the day.">
          <rect x="60" y="0" width="90" height="124" class="window"/>
          <path d="${curve}" class="demand"/>
          <line x1="0" y1="124" x2="720" y2="124" class="axis"/>
          <g class="ticks"><text x="0" y="142">00:00</text><text x="62" y="142">02:00</text><text x="150" y="142">05:00</text><text x="360" y="142">12:00</text><text x="680" y="142">24:00</text></g>
        </svg>
        <figcaption>Schematic demand shape, not data. PipePulse averages only the highlighted hours, when least water is legitimately used and leaks stand out most.</figcaption>
      </figure>
      <ol class="method">
        <li>Night flow = the two supply meters (p227 and p235), minus the water the pump (PUMP_1) carries to another area.</li>
        <li>Jump = average of the last 3 nights, minus the typical (median) night of the 7 before them.</li>
        <li>A jump of ${P.STEP.tauM3h} m³/h (cubic metres per hour) or more sends a crew, then none for ${P.STEP.cooldownNights} nights.</li>
        <li>Visits are ordered by water at stake: jump × 24 hours × 14 days.</li>
      </ol>
      <h2>What it cannot do</h2>
      <ul class="limits">${LIMITS.map(x => `<li>${x}</li>`).join('')}</ul>

      <details><summary>How the settings were chosen</summary>
      <p>One written rule chose the 3, the 7 and the 16 on 2018: the best balance of leaks reached and visits wasted, ties to the higher line. The fixed level of ${P.STEP.fixedM3h} m³/h was picked the same way. The tests rerun both searches.</p>
      </details>

      <details><summary>Change the jump yourself</summary>
      <p class="date" data-night></p>
      <label class="slider">Jump over the week before (m³/h)
        <input type="range" min="-20" max="50" step="1"></label>
      <p data-math></p>
      <p class="status" data-verdict aria-live="polite"></p>
      <button type="button" data-real>Use this night's real value</button>
      </details>

      <details><summary>What it reads</summary>
      <p>BattLeDIM L-Town is a <strong>simulated</strong> water network with labeled leaks: 782 junctions, 905 pipes, 5-minute readings, 33 pressure sensors and 3 flow meters. PipePulse uses the 3 flow meters and none of the pressure sensors. No city's live data is connected.</p>
      <figure><canvas class="map" role="img" aria-label="Schematic of the benchmark network showing supply meters p227 and p235 and the pump. Grey pipes past the pump are not watched."></canvas>
        <figcaption>Where the two supply meters and the pump sit on the benchmark's network file. Pulse speed follows the selected night's inflow; direction and width are a schematic. Grey pipes are not watched.</figcaption></figure>
      </details>

      <details><summary>What a water utility would need</summary>
      <ul class="limits">
        <li>A flow meter on every pipe that feeds the area, and on every pipe or pump that carries water out of it.</li>
        <li>About a year of night readings with dates of known leaks, to choose its own 3, 7 and 16. After that, a night needs the 9 nights before it.</li>
        <li>A new trigger level. 16 m³/h fits only this simulated network.</li>
        <li>A random-date comparison on its own records before trusting it with a crew.</li>
      </ul>
      </details>

      <details><summary>What is established, and what is ours</summary>
      <p>Watching night inflow for leaks is established practice (<a href="https://doi.org/10.2166/hydro.2012.109" target="_blank" rel="noopener">Eliades &amp; Polycarpou, 2012</a>; <a href="https://doi.org/10.3390/w11010048" target="_blank" rel="noopener">AL-Washali et al., 2019</a>). Subtracting pumped water is ordinary water accounting. What this project adds is checking every result against random dates and cutting the visit list to what a crew can do.</p>
      </details>

      <details><summary>Sources, and what each one supports</summary>
      <ol class="sources">${SOURCES.map(([cite, doi, use]) => `<li><p>${cite} <a href="https://doi.org/${doi}" rel="noopener" target="_blank">doi:${doi}</a></p><p>${use}</p></li>`).join('')}</ol></details>

      <h2>Data and AI use</h2>
      <p>Data: BattLeDIM L-Town, Zenodo DOI 10.5281/zenodo.4017659, CC BY 4.0. AI assistants (Anthropic's Claude, and Muse) wrote code, tests, design and drafts under the entrant's direction, with a GPT-generated image as early visual direction. Figures on these pages are computed in your browser from the included data.</p>`,
    init(node) {
      root = node;
      map = window.PipeMap(el('canvas.map'), D.network);
      root.addEventListener('toggle', draw, true);
      el('input[type=range]').addEventListener('input', e => { offset = +e.target.value; step(); });
      el('[data-real]').addEventListener('click', () => { offset = null; step(); });
    },
    enter() { document.body.dataset.state = 'calm'; offset = null; },
    render() { step(); draw(); },
    draw,
    frame(dt) {
      const s = store.get(), flow = M.run(D, s.year, 'step').rows[s.night].net;
      phase += dt * flow * .3; paint(flow);
    },
    key(e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return false;
      const range = el('input[type=range]');
      offset = Math.max(-20, Math.min(50, +range.value + (e.key === 'ArrowLeft' ? -1 : 1))); step(); return true;
    }
  };
};
