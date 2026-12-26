/* The L-Town network. Geometry comes from the benchmark's EPANET model.
   Flow direction and pipe width are a schematic from shortest paths to the meters. */
(function () {
  'use strict';
  const COLORS = { water: '#3b8ff5', rising: '#b4d4ff', leak: '#e8660f', quiet: '#5d708c' };

  function PipeMap(canvas, net) {
    const ctx = canvas.getContext('2d');
    const nodes = net.nodes, n = nodes.length;
    const len = (a, b) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
    const adj = nodes.map(() => []);
    net.pipes.forEach(([a, b], i) => { adj[a].push([b, i]); adj[b].push([a, i]); });
    adj[net.pump[0]].push([net.pump[1], -1]);

    /* Dijkstra from both reservoirs: distance and the pipe used to reach each node. */
    const dist = Array(n).fill(Infinity), from = Array(n).fill(null), done = Array(n).fill(false), order = [];
    net.sources.forEach(s => { dist[s] = 0; });
    for (let k = 0; k < n; k++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || dist[u] === Infinity) break;
      done[u] = true; order.push(u);
      for (const [v, pipe] of adj[u]) {
        const d = dist[u] + len(u, v);
        if (d < dist[v]) { dist[v] = d; from[v] = { node: u, pipe }; }
      }
    }
    const load = Array(n).fill(1), pipeLoad = Array(net.pipes.length).fill(1);
    for (let k = order.length - 1; k >= 0; k--) {
      const u = order[k], f = from[u];
      if (!f) continue;
      load[f.node] += load[u];
      if (f.pipe >= 0) pipeLoad[f.pipe] = load[u];
    }
    const maxLoad = Math.max(...pipeLoad);
    const pipes = net.pipes.map(([a, b, zoneC], i) => {
      const [up, down] = dist[a] <= dist[b] ? [a, b] : [b, a];
      const share = Math.sqrt(pipeLoad[i] / maxLoad);
      return { up, down, zoneC, width: share > .5 ? 3 : share > .25 ? 2 : share > .1 ? 1 : 0 };
    });
    const WIDTHS = [1.1, 1.8, 3, 5];

    let W = 0, H = 0, scale = 1, ox = 0, oy = 0;
    const X = i => ox + nodes[i][0] * scale, Y = i => oy + nodes[i][1] * scale;
    const maxY = Math.max(...nodes.map(p => p[1]));

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pad = W < 500 ? 10 : 24;
      scale = Math.min((W - 2 * pad) / 1000, (H - 2 * pad) / maxY);
      ox = (W - 1000 * scale) / 2; oy = (H - maxY * scale) / 2;
    }

    function stroke(list, width, color, alpha, dash, offset) {
      if (!list.length) return;
      ctx.beginPath();
      for (const p of list) { ctx.moveTo(X(p.up), Y(p.up)); ctx.lineTo(X(p.down), Y(p.down)); }
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.globalAlpha = alpha;
      ctx.setLineDash(dash || []); ctx.lineDashOffset = offset || 0;
      ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]);
    }

    function droplet(x, y, r, color) {
      ctx.beginPath(); ctx.moveTo(x, y - r * 1.7);
      ctx.bezierCurveTo(x + r * .5, y - r, x + r, y - r * .4, x + r, y + r * .1);
      ctx.arc(x, y + r * .1, r, 0, Math.PI);
      ctx.bezierCurveTo(x - r, y - r * .4, x - r * .5, y - r, x, y - r * 1.7);
      ctx.fillStyle = color; ctx.fill();
    }

    function tag(text, x, y, ink, bg) {
      ctx.font = '600 12px ui-monospace, Menlo, monospace';
      const w = ctx.measureText(text).width + 12;
      const left = Math.max(2, Math.min(W - w - 2, x - w / 2));
      const top = Math.max(2, Math.min(H - 22, y));
      ctx.fillStyle = bg; ctx.fillRect(left, top, w, 20);
      ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.fillText(text, left + 6, top + 10.5);
    }

    /* s: {flow, phase, ink, bg}. Grey pipes are past the pump and are not watched. */
    function draw(s) {
      ctx.clearRect(0, 0, W, H);
      const k = Math.max(.85, Math.min(1.15, scale * 1.2));
      const groups = {};
      for (const p of pipes) {
        const key = (p.zoneC ? 'c' : 'w') + p.width;
        (groups[key] = groups[key] || []).push(p);
      }
      const dashGap = Math.max(7, 2000 / Math.max(20, s.flow));
      for (let w = 0; w < 4; w++) for (const [kind, color] of [['c', COLORS.quiet], ['w', COLORS.water]]) {
        const list = groups[kind + w] || [];
        stroke(list, WIDTHS[w] * k, color, kind === 'c' ? .7 : .45);
        if (kind !== 'c') stroke(list, WIDTHS[w] * k + .4, color, 1, [5, dashGap], -s.phase);
      }
      ctx.beginPath(); ctx.moveTo(X(net.pump[0]), Y(net.pump[0])); ctx.lineTo(X(net.pump[1]), Y(net.pump[1]));
      ctx.strokeStyle = s.ink; ctx.lineWidth = 3; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
      net.sources.forEach((i, n) => {
        droplet(X(i), Y(i), W < 500 ? 6 : 9, s.ink);
        tag(['p227', 'p235'][n] + (W >= 500 ? ' meter' : ''), X(i), Y(i) - (W >= 500 ? 40 : 32), s.bg, s.ink);
      });
      tag(W >= 500 ? 'PUMP_1, subtracted' : 'pump', X(net.pump[0]), Y(net.pump[0]) - (W >= 500 ? 34 : 26), s.bg, s.ink);
    }

    return { resize, draw };
  }

  window.PipeMap = PipeMap;
  window.PIPE_COLORS = COLORS;
})();
