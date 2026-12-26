/* Year strip, random-date histogram, rolled calendar and the pump-fix chart. */
(function () {
  'use strict';
  const U = window.PipeUI, C = U.C, FONT = U.MONO;
  const setup = U.setup, months = (g, rows, x, base) => U.months(g, rows, x, base);

  function path(ctx, values, x, y) {
    ctx.beginPath();
    values.forEach((v, i) => i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)));
  }

  /* o: {rows, day, alarms, hits:Set of visit indexes, events, key, max} */
  function river(canvas, o) {
    const g = setup(canvas), { ctx, W, H } = g;
    const top = 36, base = H - 18, left = 32;
    const x = i => left + i / (o.rows.length - 1) * (W - left - 6);
    const y = v => base - v / o.max * (base - top);
    const net = o.rows.map(r => r.net);
    path(ctx, net, x, y);
    ctx.lineTo(x(o.rows.length - 1), base); ctx.lineTo(x(0), base); ctx.closePath();
    ctx.fillStyle = C.water; ctx.globalAlpha = .32; ctx.fill(); ctx.globalAlpha = 1;
    path(ctx, net, x, y); ctx.strokeStyle = C.water; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = g.soft; ctx.strokeStyle = g.line; ctx.lineWidth = 1;
    for (const v of [50, 100, 150]) {
      ctx.beginPath(); ctx.moveTo(left, y(v)); ctx.lineTo(W, y(v)); ctx.stroke();
      ctx.fillText(v, 2, y(v) + 4);
    }
    if (o.key) {
      path(ctx, o.rows.map(r => r.leak), x, y); ctx.strokeStyle = C.leak; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = C.leak;
      for (const e of o.events) {
        const i = o.rows.findIndex(r => r.date >= e.start);
        if (i >= 0) ctx.fillRect(x(i) - 1, base - 9, 2, 9);
      }
    }
    ctx.fillStyle = g.soft; ctx.fillText('m³/h', 2, 30);
    for (const a of o.alarms) {
      const px = x(a.index), past = a.index <= o.day;
      ctx.globalAlpha = past ? 1 : .4;
      ctx.beginPath(); ctx.moveTo(px - 6, 2); ctx.lineTo(px + 6, 2); ctx.lineTo(px, 16); ctx.closePath();
      if (!o.key) { ctx.fillStyle = g.ink; ctx.fill(); }
      else if (o.hits.has(a.index)) { ctx.fillStyle = C.leak; ctx.fill(); }
      else { ctx.strokeStyle = g.ink; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (o.cursor !== false) { ctx.fillStyle = g.ink; ctx.fillRect(x(o.day) - 1, 0, 2, base); }
    months(g, o.rows, x, H - 4);
  }

  /* Histogram of hits from random calendars; bars at or above the observed score are lit. */
  function hist(canvas, o) {
    const g = setup(canvas), { ctx, W, H } = g;
    const first = o.hist.findIndex(v => v > 0);
    let last = o.hist.length - 1; while (last > 0 && !o.hist[last]) last--;
    const lo = Math.max(0, Math.min(first, o.observed) - 1), hi = Math.min(o.hist.length - 1, Math.max(last, o.observed) + 1);
    const n = hi - lo + 1, step = W / n, base = H - 36, max = Math.max(...o.hist);
    for (let k = lo; k <= hi; k++) {
      const h = o.hist[k] / max * (base - 34), px = (k - lo) * step;
      ctx.fillStyle = k >= o.observed ? C.leak : C.quiet;
      if (o.hist[k]) ctx.fillRect(px + 1, base - Math.max(2, h), step - 2, Math.max(2, h));
      ctx.fillStyle = g.soft; ctx.textAlign = 'center'; ctx.fillText(k, px + step / 2, base + 14);
    }
    const mx = (o.observed - lo + .5) * step;
    ctx.fillStyle = g.ink; ctx.fillRect(mx - 1, 18, 2, base - 18);
    ctx.textAlign = mx > W * .6 ? 'right' : 'left';
    ctx.font = '600 ' + FONT;
    ctx.fillText(o.name + ': ' + o.observed, mx + (mx > W * .6 ? -6 : 6), 24);
    ctx.font = FONT; ctx.textAlign = 'center';
    ctx.fillText(W < 420 ? 'leaks found by random dates' : 'leaks found by one set of random dates', W / 2, H - 4);
    canvas.hitTest = px => { const k = lo + Math.floor(px / step); return k >= lo && k <= hi ? k : null; };
  }

  /* One rolled calendar against the leak starts. */
  function strip(canvas, o) {
    const g = setup(canvas), { ctx, W } = g;
    const x = i => 4 + i / (o.rows.length - 1) * (W - 8);
    ctx.fillStyle = g.line; ctx.fillRect(0, 19, W, 1.5);
    for (const p of o.picks) {
      ctx.beginPath(); ctx.moveTo(x(p.index) - 5, 4); ctx.lineTo(x(p.index) + 5, 4); ctx.lineTo(x(p.index), 17); ctx.closePath();
      if (o.hits.has(p.date)) { ctx.fillStyle = C.leak; ctx.fill(); }
      else { ctx.strokeStyle = g.ink; ctx.lineWidth = 1.3; ctx.stroke(); }
    }
    ctx.fillStyle = C.leak;
    for (const e of o.events) {
      const i = o.rows.findIndex(r => r.date >= e.start);
      if (i >= 0) ctx.fillRect(x(i) - 1, 23, 2, 11);
    }
    months(g, o.rows, x, 52);
  }

  /* The pump correction. t = 0 raw meters, t = 1 pumped water subtracted. */
  function fix(canvas, o) {
    const g = setup(canvas), { ctx, W, H } = g;
    const top = 26, base = H - 22, right = 8;
    const x = i => 30 + i / (o.rows.length - 1) * (W - 30 - right);
    const y = v => base - v / o.max * (base - top);
    ctx.strokeStyle = g.line; ctx.fillStyle = g.soft; ctx.lineWidth = 1;
    for (let v = 0; v <= o.max; v += 50) {
      ctx.beginPath(); ctx.moveTo(30, y(v)); ctx.lineTo(W - right, y(v)); ctx.stroke(); ctx.fillText(v, 2, y(v) + 4);
    }
    ctx.fillText('m³/h', 2, 12);
    const measured = o.rows.map(r => r.p227 + r.p235 - r.pump * o.t);
    path(ctx, measured, x, y); ctx.strokeStyle = C.water; ctx.lineWidth = 2; ctx.stroke();
    path(ctx, o.rows.map(r => r.leak), x, y); ctx.strokeStyle = C.leak; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = g.ink;
    ctx.fillText(o.t > .5 ? 'blue: night flow, corrected' : 'blue: supply meters, raw', W - right, 12);
    ctx.fillText('orange: real leak flow', W - right, base - 8);
    ctx.textAlign = 'left';
    if (o.cursor !== null) ctx.fillRect(x(o.cursor) - .5, top, 1, base - top);
    months(g, o.rows, x, H - 5);
    canvas.hitTest = px => Math.max(0, Math.min(o.rows.length - 1, Math.round((px - 30) / (W - 30 - right) * (o.rows.length - 1))));
  }

  window.PipeCharts = { river, hist, strip, fix };
})();
