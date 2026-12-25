/* PipePulse core — pure, testable, no DOM, no network.
   Works in browser (window.PipePulse) and Node (module.exports). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PipePulse = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const CONFIG = Object.freeze({
    baselineWindowNights: 28, // trailing nights forming the adaptive baseline
    baselineGapNights: 2,     // most-recent nights excluded from baseline (leak ramp)
    smoothNights: 3,          // current value = mean of last 3 nights
    minBaselineNights: 14,
    scaleFloorM3h: 2.0,       // MAD scale floor, m3/h, avoids z blow-ups on flat districts
    alarmThresholdZ: 1.5,     // FROZEN on BattLeDIM 2018 (max F1); never tuned on 2019
    cooldownNights: 10,       // min nights between dispatch alarms (crew capacity)
    matchWindowDays: 21,      // evaluation only: alarm counts as detection if a labeled
                              // leak started 0..21 days before it (incipient leaks ramp)
    horizonDays: 14           // expected-saved horizon: days until next review cycle
  });

  function median(xs) {
    if (!xs.length) return NaN;
    const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;

  /* Robust adaptive-baseline z-score for one district's nightly series.
     values: number[] (night flow, m3/h). Returns [{index, value, baseline, excess, z}] */
  function robustZSeries(values, cfg = CONFIG) {
    return values.map((_, i) => {
      const cur = mean(values.slice(Math.max(0, i - cfg.smoothNights + 1), i + 1));
      const base = values.slice(
        Math.max(0, i - cfg.baselineGapNights - cfg.baselineWindowNights),
        Math.max(0, i - cfg.baselineGapNights));
      if (base.length < cfg.minBaselineNights)
        return { index: i, value: cur, baseline: null, excess: null, z: 0, warmup: true };
      const med = median(base);
      const mad = median(base.map(x => Math.abs(x - med)));
      const scale = Math.max(1.4826 * mad, cfg.scaleFloorM3h);
      return { index: i, value: cur, baseline: med, excess: cur - med, z: (cur - med) / scale, warmup: false };
    });
  }

  /* Score every night across districts; network score = worst (max-z) district.
     rows: [{date, flows:{districtId:m3h}}] -> [{date, z, excess, district, perDistrict}] */
  function scoreNights(rows, cfg = CONFIG) {
    const districts = Object.keys(rows[0].flows);
    const per = {};
    for (const d of districts) per[d] = robustZSeries(rows.map(r => r.flows[d]), cfg);
    return rows.map((r, i) => {
      let best = null;
      for (const d of districts) {
        const s = per[d][i];
        if (!best || s.z > best.z) best = { district: d, ...s };
      }
      return { date: r.date, index: i, z: best.z, excess: best.excess,
               district: best.district, warmup: best.warmup,
               perDistrict: Object.fromEntries(districts.map(d => [d, per[d][i]])) };
    });
  }

  /* Threshold + cooldown -> dispatch alarms. */
  function extractAlarms(scored, cfg = CONFIG) {
    const out = []; let last = -Infinity;
    for (const s of scored) {
      if (!s.warmup && s.z >= cfg.alarmThresholdZ && s.index - last > cfg.cooldownNights) {
        out.push({ date: s.date, index: s.index, district: s.district, z: s.z, excessM3h: s.excess });
        last = s.index;
      }
    }
    return out;
  }

  /* Rank alarms as a crew dispatch queue by expected water saved if dispatched now
     vs waiting one review horizon. Confidence proxy is a monotone squash of z —
     it is a ranking weight, NOT a calibrated probability (labeled as such in UI). */
  function rankQueue(alarms, cfg = CONFIG) {
    return alarms.map(a => {
      const weight = a.z / (a.z + 1.5);
      const expectedSavedM3 = Math.max(0, a.excessM3h) * 24 * cfg.horizonDays * weight;
      return { ...a, weight, expectedSavedM3,
               expectedSavedGal: expectedSavedM3 * 264.172 };
    }).sort((a, b) => b.expectedSavedM3 - a.expectedSavedM3)
      .map((a, i) => ({ rank: i + 1, ...a,
        // Priority follows dispatch order (the queue rank), so the crew
        // brief never shows rank 1 as lower priority than rank 2.
        priority: i < 3 ? 'P1 — dispatch now' : i < 8 ? 'P2 — dispatch this week' : 'P3 — inspect / monitor' }));
  }

  const dayMs = 86400000;
  const toDay = d => Math.round(Date.parse(d + 'T00:00:00Z') / dayMs);

  /* Event-level evaluation against labeled leak starts. Each leak matched at most once,
     to the earliest unmatched alarm inside [start, start+window]. Ground truth is used
     ONLY here, never by the detector. */
  function evaluateAlarms(alarms, events, cfg = CONFIG) {
    const used = new Set(); const matches = []; const falseAlarms = [];
    for (const a of [...alarms].sort((x, y) => x.date < y.date ? -1 : 1)) {
      const cand = events.filter(e => !used.has(e.id) &&
        toDay(a.date) - toDay(e.start) >= 0 && toDay(a.date) - toDay(e.start) <= cfg.matchWindowDays)
        .sort((x, y) => toDay(a.date) - toDay(x.start) - (toDay(a.date) - toDay(y.start)))[0];
      if (cand) { used.add(cand.id); matches.push({ alarm: a, event: cand, delayDays: toDay(a.date) - toDay(cand.start) }); }
      else falseAlarms.push(a);
    }
    const tp = matches.length, fp = falseAlarms.length;
    const delays = matches.map(m => m.delayDays).sort((a, b) => a - b);
    return { tp, fp, alarms: alarms.length, events: events.length,
             precision: alarms.length ? tp / alarms.length : 0,
             recall: events.length ? tp / events.length : 0,
             medianDelayDays: delays.length ? median(delays) : null,
             matches, falseAlarms, missed: events.filter(e => !used.has(e.id)) };
  }

  /* Precision among the top-k of the ranked dispatch queue (the order a
     crew would actually work), with true positives taken from the
     full-set alarm->leak matching — so the headline number is exactly
     what a reader counts in the top-k queue rows. Retrospective over
     the evaluation year, like the queue itself. */
  function precisionAtK(alarms, events, k, cfg = CONFIG) {
    const hitDates = new Set(evaluateAlarms(alarms, events, cfg).matches.map(m => m.alarm.date));
    const tp = rankQueue(alarms, cfg).slice(0, k).filter(q => hitDates.has(q.date)).length;
    return { k, tp, precision: k ? tp / k : 0 };
  }

  /* Deterministic SYNTHETIC district simulator for the deployment demo.
     Clearly synthetic: seeded PRNG, invented districts, injected leaks.
     Never used for any validation claim. */
  function simulateDistricts(seed = 42, nights = 90) {
    let s = seed >>> 0;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const defs = [
      { id: 'North DMA', base: 62, leakNight: 58, leakM3h: 14 },
      { id: 'Bayou DMA', base: 48, leakNight: 71, leakM3h: 9 },
      { id: 'Heights DMA', base: 55, leakNight: -1, leakM3h: 0 },
      { id: 'East DMA', base: 70, leakNight: 80, leakM3h: 22 },
      { id: 'South DMA', base: 44, leakNight: -1, leakM3h: 0 }
    ];
    const rows = [];
    for (let i = 0; i < nights; i++) {
      const flows = {};
      for (const d of defs) {
        const weekly = 1 + 0.08 * Math.sin((i % 7) / 7 * 2 * Math.PI);
        const leak = d.leakNight >= 0 && i >= d.leakNight
          ? d.leakM3h * Math.min(1, (i - d.leakNight + 1) / 10) : 0; // incipient ramp
        flows[d.id] = +(d.base * weekly + leak + (rnd() - 0.5) * 6).toFixed(2);
      }
      rows.push({ date: 'sim-night-' + (i + 1), flows });
    }
    return { rows, injected: defs.filter(d => d.leakNight >= 0)
      .map(d => ({ district: d.id, leakNight: d.leakNight + 1, leakM3h: d.leakM3h })) };
  }

  return { CONFIG, median, mean, robustZSeries, scoreNights, extractAlarms,
           rankQueue, evaluateAlarms, precisionAtK, simulateDistricts };
});
