/* What the detector sees: night flow against last week's median, and the step against the line. */
(function () {
  'use strict';
  const U = window.PipeUI, C = U.C, P = window.PipePulse;

  /* o: {rows, series, alarms, cursor, from, to, mark (leak start index|null)} */
  function draw(canvas, o) {
    const g = U.setup(canvas), { ctx, W, H } = g;
    const from = o.from || 0, to = o.to === undefined ? o.rows.length - 1 : o.to, left = 34;
    const x = i => left + (i - from) / (to - from || 1) * (W - left - 4);
    const idx = []; for (let i = from; i <= to; i++) idx.push(i);
    const top = { a: 18, b: H * .56 }, bot = { a: H * .66, b: H - 18 };
    const flows = idx.map(i => o.rows[i].net);
    const hi = Math.max(...flows, ...idx.map(i => (o.series[i].baseline || 0) + P.STEP.tauM3h));
    const lo = from || to < o.rows.length - 1 ? Math.min(...flows) - 8 : 0;
    const y = v => top.b - (v - lo) / (hi - lo || 1) * (top.b - top.a);
    const steps = idx.map(i => o.series[i].excess).filter(v => v !== null);
    const sHi = Math.max(P.STEP.tauM3h * 1.4, ...steps), sLo = Math.min(-P.STEP.tauM3h, ...steps);
    const sy = v => bot.b - (v - sLo) / (sHi - sLo) * (bot.b - bot.a);

    const line = (get, yy, color, width, dash) => {
      ctx.beginPath(); let pen = false;
      for (const i of idx) {
        const v = get(i);
        if (v === null) { pen = false; continue; }
        pen ? ctx.lineTo(x(i), yy(v)) : ctx.moveTo(x(i), yy(v)); pen = true;
      }
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    };

    /* The band between the reference and the line: inside it, no visit. */
    ctx.fillStyle = C.quiet; ctx.globalAlpha = .28;
    for (const i of idx) {
      const b = o.series[i].baseline;
      if (b !== null) ctx.fillRect(x(i), y(b + P.STEP.tauM3h), Math.max(1.2, (W - left) / idx.length), y(b) - y(b + P.STEP.tauM3h));
    }
    ctx.globalAlpha = 1;
    line(i => o.series[i].baseline, y, g.soft, 1.2, [4, 3]);
    line(i => o.rows[i].net, y, C.water, 2);

    ctx.fillStyle = g.soft; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(Math.round(hi), 0, top.a + 8); ctx.fillText(Math.round(lo), 0, top.b);
    
    ctx.fillStyle = g.line; ctx.fillRect(left, sy(0), W - left, 1);
    ctx.strokeStyle = C.leak; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(left, sy(P.STEP.tauM3h)); ctx.lineTo(W, sy(P.STEP.tauM3h)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = g.soft; ctx.fillText(P.STEP.tauM3h, 8, sy(P.STEP.tauM3h) + 4); ctx.fillText('0', 16, sy(0) + 4);
    line(i => o.series[i].excess, sy, g.ink, 1.4);

    for (const a of o.alarms) {
      if (a.index < from || a.index > to) continue;
      ctx.beginPath(); ctx.moveTo(x(a.index) - 6, top.a - 4); ctx.lineTo(x(a.index) + 6, top.a - 4); ctx.lineTo(x(a.index), top.a + 9);
      ctx.fillStyle = C.leak; ctx.fill();
      ctx.beginPath(); ctx.arc(x(a.index), sy(o.series[a.index].excess), 4.5, 0, 7); ctx.fill();
    }
    if (o.mark !== null && o.mark !== undefined && o.mark >= from && o.mark <= to) {
      ctx.fillStyle = C.leak; ctx.fillRect(x(o.mark) - 1, top.a, 2, bot.b - top.a);
      ctx.textAlign = x(o.mark) > W * .6 ? 'right' : 'left';
      ctx.fillStyle = g.ink; ctx.fillText('leak starts', x(o.mark) + (x(o.mark) > W * .6 ? -5 : 5), top.b - 4);
    }
    if (o.cursor !== null && o.cursor !== undefined) { ctx.fillStyle = g.ink; ctx.fillRect(x(o.cursor) - 1, top.a, 2, bot.b - top.a); }
    /* Titles go on last, on a backing, so the cursor never strikes through them. */
    for (const [text, ty] of [['Night flow (m³/h)', 11], ['Jump over the week before (m³/h)', bot.a - 6]]) {
      ctx.textAlign = 'left';
      ctx.fillStyle = g.bg; ctx.fillRect(left, ty - 11, ctx.measureText(text).width + 8, 15);
      ctx.fillStyle = g.ink; ctx.fillText(text, left + 3, ty);
    }
    U.months(g, o.rows, x, H - 4, from, to);
    canvas.hitTest = px => Math.max(from, Math.min(to, Math.round(from + (px - left) / (W - left - 4) * (to - from))));
  }

  window.PipeTimeline = { draw };
})();
