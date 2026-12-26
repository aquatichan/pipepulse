/* The night rivers: the two supply meters, and what is left once pumped water is removed.
   Thickness is each night's 02:00 to 05:00 mean flow, all on one scale. */
(function () {
  'use strict';
  const U = window.PipeUI, C = U.C;
  const BANDS = [
    { meter: 'p227', at: .17, label: 'Supply meter 1' },
    { meter: 'p235', at: .43, label: 'Supply meter 2' },
    { meter: 'net', at: .73, label: 'Watched: both meters minus pumped water' }
  ];
  const MAX = 200;

  /* o: {rows, alarms, cursor (index|null), meter, phase} */
  function draw(canvas, o) {
    const g = U.setup(canvas), { ctx, W, H } = g;
    const x = i => i / (o.rows.length - 1) * W;
    const scale = H * .27 / MAX;
    /* Visits are at least 10 nights apart; skip rings where they would collide. */
    const rings = W / o.rows.length * 10 > 28;
    const half = (meter, i) => o.rows[i][meter] * scale / 2;
    const mean = meter => o.rows.reduce((a, r) => a + r[meter], 0) / o.rows.length;

    const shape = (meter, cy, from, to) => {
      ctx.beginPath();
      for (let i = from; i <= to; i++) ctx.lineTo(x(i), cy - half(meter, i));
      for (let i = to; i >= from; i--) ctx.lineTo(x(i), cy + half(meter, i));
      ctx.closePath();
    };

    for (const b of BANDS) {
      const cy = b.at * H, on = !o.meter || o.meter === b.meter;
      shape(b.meter, cy, 0, o.rows.length - 1);
      ctx.fillStyle = C.water; ctx.globalAlpha = on ? .85 : .45; ctx.fill(); ctx.globalAlpha = 1;
      /* Current lines move at a speed set by the mean flow. */
      ctx.save(); ctx.clip();
      ctx.strokeStyle = g.bg; ctx.lineWidth = 1.5; ctx.globalAlpha = .55;
      ctx.setLineDash([14, 26]); ctx.lineDashOffset = -(o.phase || 0) * mean(b.meter);
      for (const k of [-.45, 0, .45]) {
        ctx.beginPath();
        for (let i = 0; i < o.rows.length; i += 3) ctx.lineTo(x(i), cy + k * half(b.meter, i));
        ctx.stroke();
      }
      ctx.restore(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }

    const net = BANDS[2].at * H;
    for (const a of o.alarms) {
      const from = Math.max(0, a.index - 2), to = Math.min(o.rows.length - 1, a.index + 2);
      shape('net', net, from, to); ctx.fillStyle = C.leak; ctx.fill();
      if (!rings && a.index !== o.cursor) continue;
      const r = a.index === o.cursor ? 17 : 13;
      ctx.beginPath(); ctx.arc(x(a.index), net, r, 0, 7);
      ctx.strokeStyle = C.leak; ctx.lineWidth = a.index === o.cursor ? 4 : 2; ctx.stroke();
    }

    if (o.cursor !== null && o.cursor !== undefined) {
      ctx.fillStyle = g.ink; ctx.fillRect(x(o.cursor) - 1, 0, 2, H);
    }
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    for (const b of BANDS) {
      const y = b.at * H - MAX * .34 * scale;
      const w = ctx.measureText(b.label).width;
      ctx.fillStyle = g.bg; ctx.fillRect(0, y - 17, w + 10, 16);
      ctx.fillStyle = g.ink; ctx.fillText(b.label, 4, y - 5);
    }
    U.months(g, o.rows, x, H - 3);
    canvas.hitTest = py => BANDS.reduce((a, b) => Math.abs(b.at * H - py) < Math.abs(a.at * H - py) ? b : a).meter;
  }

  window.PipeRivers = { draw };
})();
