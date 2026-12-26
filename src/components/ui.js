/* Small shared helpers, and the page registry main.js mounts. */
(function () {
  'use strict';
  const C = { water: '#3b8ff5', rising: '#b4d4ff', leak: '#e8660f', quiet: '#5d708c' };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONO = '12px ui-monospace, Menlo, Consolas, monospace';

  const $ = (root, s) => root.querySelector(s);
  const $$ = (root, s) => [...root.querySelectorAll(s)];
  const num = v => Math.round(v).toLocaleString('en-US');
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Size a canvas to its box and return the page's current ink colors. */
  function setup(canvas) {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    const css = getComputedStyle(document.body), v = name => css.getPropertyValue(name).trim();
    ctx.font = MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.setLineDash([]); ctx.globalAlpha = 1;
    return { ctx, W: r.width, H: r.height, ink: v('--ink'), soft: v('--soft'), line: v('--line'), bg: v('--bg') };
  }

  function months(g, rows, x, base, from = 0, to = rows.length - 1) {
    g.ctx.fillStyle = g.soft; g.ctx.textBaseline = 'alphabetic'; g.ctx.textAlign = 'left';
    let month = -1;
    for (let i = from; i <= to; i++) {
      const m = +rows[i].date.slice(5, 7) - 1;
      if (m !== month) { month = m; if ((g.W > 560 || m % 3 === 0) && x(i) < g.W - 24) g.ctx.fillText(MONTHS[m], x(i) + 2, base); }
    }
  }

  function press(root, attr, value) {
    $$(root, `[data-${attr}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === String(value))));
  }

  window.PIPE_COLORS = C;
  window.PipeUI = { C, $, $$, num, still, setup, months, press, MONO };
  window.PipePages = {};
})();
