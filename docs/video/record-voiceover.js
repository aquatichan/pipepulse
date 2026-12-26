// Records the run-through timed to the voiceover, with zooms and markers.
// PW=<playwright dir> node docs/video/record-voiceover.js <outdir>
const pw = require(process.env.PW || 'playwright'), path = require('path');
const END = 105.6;

/* Runs in every page: zoom the body, draw a marker, show a cursor. */
const helpers = () => addEventListener('DOMContentLoaded', () => {
  const css = document.createElement('style');
  css.textContent = `html{overflow:hidden}
    body{transform-origin:0 0;transition:transform .7s cubic-bezier(.45,0,.2,1),background-color .45s,color .45s!important}
    .vo-mark{position:fixed;z-index:98;border:4px solid #ffd23f;box-shadow:0 0 0 2px #000a,0 0 18px #ffd23f66;border-radius:10px;pointer-events:none}
    .vo-dot{position:fixed;z-index:99;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,255,255,.6);border:2px solid #000;pointer-events:none;left:720px;top:470px}`;
  document.head.appendChild(css);
  const dot = document.createElement('div'); dot.className = 'vo-dot'; document.documentElement.appendChild(dot);
  addEventListener('mousemove', e => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; });
  addEventListener('mousedown', () => dot.animate([{ transform: 'scale(2.2)' }, { transform: 'scale(1)' }], 400));

  let z = { s: 1, x: 0, y: 0 };
  /* target: {sel, text?, n?}. With text, the box hugs that phrase inside sel. */
  const rect = t => {
    const all = [...document.querySelectorAll(t.sel)].filter(e => e.getClientRects().length);
    if (!t.text) { const e = all[t.n || 0]; if (!e) throw new Error('no element ' + t.sel); return e.getBoundingClientRect(); }
    for (const root of all) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
      let s = '', node;
      while ((node = walk.nextNode())) { nodes.push([node, s.length]); s += node.data; }
      const i = s.indexOf(t.text);
      if (i < 0) continue;
      const at = k => { const [n, start] = [...nodes].reverse().find(([, a]) => a <= k); return [n, k - start]; };
      const r = document.createRange();
      r.setStart(...at(i)); const [en, eo] = at(i + t.text.length - 1); r.setEnd(en, eo + 1);
      return r.getBoundingClientRect();
    }
    throw new Error('no text ' + t.text);
  };
  window.__clear = () => document.querySelectorAll('.vo-mark').forEach(m => m.remove());
  window.__zoom = (t, s) => {
    __clear();
    let x = 0, y = 0;
    if (s > 1) {
      const r = rect(t);
      const cx = (r.left + r.width / 2 + scrollX - z.x) / z.s, cy = (r.top + r.height / 2 + scrollY - z.y) / z.s;
      const h = Math.max(innerHeight, document.body.offsetHeight);
      x = Math.min(0, Math.max(innerWidth * (1 - s), innerWidth / 2 - cx * s));
      y = Math.min(scrollY, Math.max(innerHeight + scrollY - h * s, innerHeight / 2 + scrollY - cy * s));
    }
    z = { s, x, y };
    document.body.style.transform = s > 1 ? `translate(${x}px,${y}px) scale(${s})` : 'none';
  };
  window.__mark = (t, shape, keep) => {
    if (!keep) __clear();
    const r = rect(t), pad = shape === 'circle' ? 18 : 8, m = document.createElement('div');
    m.className = 'vo-mark';
    m.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px;${shape === 'circle' ? 'border-radius:50%' : ''}`;
    document.documentElement.appendChild(m);
    m.animate([{ transform: 'scale(1.25)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 280, easing: 'ease-out' });
    return { x: r.right + pad - 4, y: r.bottom + pad - 4 };
  };
});

(async () => {
  const out = process.argv[2], root = path.resolve(__dirname, '../..');
  const b = await pw.chromium.launch(process.env.EXE ? { executablePath: process.env.EXE } : {});
  const size = { width: 1440, height: 900 };
  const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 2, recordVideo: { dir: out, size } });
  await ctx.addInitScript(helpers);
  const born = Date.now(), p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const slide = n => p.goto('file://' + __dirname + '/' + n);
  await slide('slide-1-problem.html'); await p.waitForTimeout(500);
  const t0 = Date.now(), lead = (t0 - born) / 1000, late = [];
  const at = async s => { const d = t0 + s * 1000 - Date.now(); if (d > 0) await p.waitForTimeout(d); else if (d < -500) late.push(`${s}s +${(-d / 1000).toFixed(1)}`); };
  const S = 'section.screen:not([hidden]) ';
  const T = (sel, text, n) => ({ sel, text, n });

  const zoom = (t, s) => p.evaluate(([t, s]) => __zoom(t, s), [t, s]);
  const wide = () => zoom(null, 1);
  const move = (x, y) => p.mouse.move(x, y, { steps: 16 });
  /* Box or circle a thing and rest the cursor on its corner. */
  const mark = async (t, shape = 'box', keep = false) => { const c = await p.evaluate(([t, sh, k]) => __mark(t, sh, k), [t, shape, keep]); await move(c.x, c.y); };
  /* Zoom in at time s, then mark once the zoom has landed. */
  const focus = async (s, t, scale, shape, around) => { await at(s); await zoom(around || t, scale); await p.waitForTimeout(760); await mark(t, shape); };
  /* Mark the button, then press it. */
  const press = async (s, sel) => { await at(s - .7);
    /* Measure only once any zoom-out has finished, or the box lands where the button was. */
    await p.waitForFunction(() => !document.body.getAnimations().some(a => a.transitionProperty === 'transform'));
    await mark(T(sel)); const q = await p.locator(sel).first().boundingBox();
    await move(q.x + q.width / 2, q.y + q.height / 2); await at(s);
    /* The box must still sit on the button when it is pressed, and go before the page moves. */
    const off = await p.evaluate(sel => { const m = document.querySelector('.vo-mark'), e = document.querySelector(sel);
      if (!m || !e) return null; const a = m.getBoundingClientRect(), b = e.getBoundingClientRect();
      return Math.round(Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2)); }, sel);
    if (off === null || off > 4) errors.push(`${s}s box off ${sel} by ${off}px`);
    await p.evaluate(() => __clear()); await p.locator(sel).first().click(); };
  async function scroll(sel, offset = 90, ms = 800) {
    await wide();
    await p.evaluate(([sel, offset, ms]) => new Promise(done => {
      const el = document.querySelector('section.screen:not([hidden]) ' + sel);
      const from = scrollY, to = Math.max(0, Math.min(document.body.scrollHeight - innerHeight, el.getBoundingClientRect().top + scrollY - offset));
      let t0; const tick = now => { t0 ??= now; const k = Math.min(1, (now - t0) / ms);
        scrollTo(0, from + (to - from) * (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2)); k < 1 ? requestAnimationFrame(tick) : done(); };
      requestAnimationFrame(tick);
    }), [sel, offset, ms]);
  }
  const app = async hash => { await p.goto('file://' + root + '/index.html' + hash); await p.waitForTimeout(150); };
  const nav = async (s, name) => { await at(s - 1.3); await wide(); await p.waitForTimeout(450); await p.evaluate(() => scrollTo(0, 0)); await press(s, `.top nav a[data-page="${name}"]`);
    /* A click that lands mid-zoom can miss; make sure the page really changed. */
    await p.evaluate(n => { if (location.hash !== '#/' + n) location.hash = '#/' + n; }, name);
    await p.waitForTimeout(150); await p.evaluate(() => __clear()); };

  // 1. The problem
  await focus(1.2, T('.big'), 1.12);
  await at(6); await wide(); await p.evaluate(() => __clear());

  // 2. Overview
  await at(10.3); await app(''); await p.click('[data-reset]');
  await focus(13.2, T(S + '.result b'), 1.35, 'box', T(S + '.result'));
  await focus(17.6, T(S + '.result', 'about 5'), 1.35, 'circle', T(S + '.result'));

  // 3. Night by night
  await nav(19.5, 'operate');
  await scroll('.lede.how', 20, 500);
  // Published night-flow figure, over the "two and five in the morning" line.
  await at(20.8); await p.evaluate(() => {
    const d = document.createElement('div'); d.id = 'vo-fig';
    d.style.cssText = 'position:fixed;inset:0;z-index:120;background:#0a1628;color:#eef4fb;font-family:"Avenir Next",sans-serif;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px';
    d.innerHTML = '<div style="font:800 46px/1.15 \'Avenir Next Condensed\',sans-serif">Flow drops overnight. Utilities watch that low point for leaks.</div>'
      + '<img src="docs/video/figures/al-washali-2019-fig5.webp" style="width:1240px;background:#fff;border-radius:6px">'
      + '<div style="font-size:24px">Measured in <b>another network</b> with intermittent supply, not this simulated town. MNF = minimum night flow.</div>'
      + '<div style="font-size:18px;color:#a9bbd3">AL-Washali et al. (2019), Water 11(1), 48, Figure 5. CC BY 4.0.</div>';
    document.documentElement.appendChild(d);
    return d.querySelector('img').decode();
  });
  await at(24.1); await p.evaluate(() => document.getElementById('vo-fig').remove());
  await press(24.9, S + '[data-prev]');
  await p.evaluate(() => __clear());
  for (let i = 0; i < 11; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(70); }
  await focus(26.2, T(S + '[data-status]', 'jumped 35.7 m³/h'), 1.45);
  await focus(30.3, T(S + '[data-readings] div', null, 2), 1.45);
  await focus(31.3, T(S + '[data-status]', 'Send the crew'), 1.45);

  // 4. How many visits
  await at(32.8); await p.evaluate(() => __clear()); await scroll('.dispatchhead', 90, 500);
  await press(34.15, S + '[data-cap="4"]');
  await focus(34.4, T(S + '[data-claim]', '3 of these 4'), 1.45);
  /* Stay zoomed: both buttons and the count stay on screen. */
  await press(36.9, S + '[data-cap="10"]');
  await at(37.1); await mark(T(S + '[data-claim]', '8 of these 10'));

  // 5. Simple alarm
  await nav(39.9, 'naive');
  await press(40.6, S + '[data-rule="fixed"]');
  await focus(40.9, T(S + 'tbody tr td[data-col="fixed"]', null, 1), 1.15, 'circle', T(S + 'table'));
  await focus(42.9, T(S + '.trade', 'one visit every 11th night'), 1.12, 'box', T(S + '.trade'));
  await focus(46.2, T(S + 'tbody tr td[data-col="fixed"]'), 1.15, 'circle', T(S + 'table'));
  await focus(47.9, T(S + 'tbody tr td[data-col="fixed"]', null, 2), 1.15, 'circle', T(S + 'table'));

  // 6. The first version (swappable slot)
  await at(49.7); await slide('slide-2-random.html');
  await focus(51.5, T('.pair > div'), 1.1, 'box', T('body'));
  await focus(57.2, T('.pair .big', null, 1), 1.1, 'circle', T('body'));

  // 7. What changed
  await at(58.9); await app('#/missed');
  await press(60.2, S + 'details summary');
  await at(60.4); await p.evaluate(() => __clear()); await scroll('[data-pump]', 260, 600);
  await focus(61.3, T(S + 'details p', 'a new jump rule and a 7-day window'), 1.08, 'box', T(S + 'details p'));
  await at(62.6); await wide(); await p.evaluate(() => __clear());
  await press(63.8, '[data-pump]');
  await focus(65.3, T('[data-fixcap]', '0.95, up from 0.86'), 1.08, 'box', T('[data-fixcap]'));

  // 8. The new test
  await nav(70.2, 'proof');
  await at(70.6); await scroll('.dispatchhead', 90, 600);
  await press(72.3, S + '[data-reveal]');
  await focus(73.6, T(S + '[data-score] b'), 1.18, 'circle');
  await at(75.6); await p.evaluate(() => __clear()); await scroll('.split', 70, 700);
  await focus(76.6, T(S + '.split figcaption', '131 of 10,000 random calendars'), 1.55);

  // 9. Published results (swappable slot)
  await at(81.4); await slide('slide-3-published.html');
  await focus(84.2, T('.row', '65% of leaks'), 1.1, 'box', T('body'));
  await focus(88.3, T('p', 'within 300 m'), 1.1, 'box', T('body'));

  // 10. Limits
  await at(91.3); await app('#/method');
  await p.evaluate(() => { const h = [...document.querySelectorAll('section.method h2')].find(x => x.textContent === 'What it cannot do'); scrollTo(0, h.getBoundingClientRect().top + scrollY - 60); });
  await focus(92.2, T(S + '.limits li', 'It reached 9 of 19 leaks within a week'), 1.45);
  await focus(95.6, T(S + '.limits li', 'It does not say which pipe'), 1.45);
  await focus(97.2, T(S + '.limits li', 'With 1 or 2 nights of smoothing'), 1.45);

  // 11. The one page
  await nav(100, 'export');
  await focus(100.9, T('#sheet th', 'Visit date'), 1.35);
  await focus(102.4, T('#sheet .caveats'), 1.3);
  await at(END);
  await ctx.close(); await b.close();
  console.log(JSON.stringify({ lead, late, errors }));
})();
