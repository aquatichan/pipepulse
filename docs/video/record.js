// Records the 2-minute run-through. PW=<playwright dir> node docs/video/record.js <outdir>
const pw = require(process.env.PW || 'playwright'), path = require('path');
(async () => {
  const out = process.argv[2], root = path.resolve(__dirname, '../..');
  const b = await pw.chromium.launch(process.env.EXE ? { executablePath: process.env.EXE } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: out, size: { width: 1440, height: 900 } } });
  await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('.top')) return;
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;z-index:99;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid #000;pointer-events:none;left:720px;top:450px';
    document.body.appendChild(d);
    addEventListener('mousemove', e => { d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; });
    addEventListener('mousedown', () => d.animate([{ transform: 'scale(1.8)' }, { transform: 'scale(1)' }], 350));
  }));
  const born = Date.now(), p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  const slide = n => p.goto('file://' + __dirname + '/' + n);
  await slide('slide-1-problem.html'); await p.waitForTimeout(300);
  const t0 = Date.now(), lead = (t0 - born) / 1000, log = [];
  const at = async (s, what) => { const d = t0 + s * 1000 - Date.now(); if (d > 0) await p.waitForTimeout(d);
    else if (d < -700) log.push(`late ${(-d / 1000).toFixed(1)}s`); if (what) log.push(`${s}s ${what}`); };
  const click = async sel => { const l = p.locator(sel).first(); const r = await l.boundingBox();
    if (r.y < 0 || r.y + r.height > 900) await scroll(sel, 300);
    const q = await l.boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2, { steps: 28 }); await p.waitForTimeout(250); await l.click(); };
  async function scroll(sel, offset = 90, ms = 1300) {
    await p.evaluate(([sel, offset, ms]) => new Promise(done => {
      const el = [...document.querySelectorAll('section.screen:not([hidden]) ' + sel)][0];
      const from = scrollY, to = Math.max(0, Math.min(document.body.scrollHeight - innerHeight, el.getBoundingClientRect().top + scrollY - offset));
      let t0; const tick = now => { t0 ??= now; const k = Math.min(1, (now - t0) / ms);
        scrollTo(0, from + (to - from) * (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2)); k < 1 ? requestAnimationFrame(tick) : done(); };
      requestAnimationFrame(tick);
    }), [sel, offset, ms]);
  }
  const nav = async name => { if (await p.evaluate(() => scrollY > 0)) await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })), await p.waitForTimeout(700);
    await click(`.top nav a[data-page="${name}"]`); };
  const S = 'section.screen:not([hidden]) ';

  await at(11, 'Overview');
  await p.goto('file://' + root + '/index.html'); await p.click('[data-reset]');
  await at(21, 'Night by night'); await nav('operate');
  await at(23); await scroll('.lede.how', 20);
  await at(25); await click(S + '[data-prev]');
  await at(28, 'step forward to 28 Jan');
  for (let i = 0; i < 11; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(420); }
  await at(38, 'visit list'); await scroll('.dispatchhead', 60);
  await at(40.5); await click(S + '[data-cap="4"]');
  await at(43.5); await click(S + '[data-cap="10"]');
  await at(47, 'Simple alarm'); await nav('naive');
  await at(50); await click(S + '[data-rule="fixed"]');
  await at(53.5); await scroll('.trade', 90);
  await at(60, 'random-dates slide'); await slide('slide-2-random.html');
  await at(72, 'Misses, pump fix'); await p.goto('file://' + root + '/index.html#/missed');
  await at(73); await click(S + 'details summary');
  await at(74.5); await scroll('[data-pump]', 200);
  await at(77); await click('[data-pump]');
  await at(83, 'Test results'); await nav('proof');
  await at(85); await scroll('.dispatchhead', 30);
  await at(87); await click('[data-reveal]');
  await at(92, 'histogram'); await scroll('.split', 80);
  await at(100, 'published slide'); await slide('slide-3-published.html');
  await at(113, 'limits'); await p.goto('file://' + root + '/index.html#/method');
  await p.evaluate(() => { const h = [...document.querySelectorAll('section.method h2')].find(x => x.textContent === 'What it cannot do'); scrollTo(0, h.getBoundingClientRect().top + scrollY - 60); });
  await at(124, 'Crew sheet'); await nav('export');
  await at(132, 'end');
  await ctx.close(); await b.close();
  console.log(JSON.stringify({ lead, log, errors }));
})();
