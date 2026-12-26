/* PipePulse core: pure, testable, no DOM, no network.
   Works in browser (window.PipePulse) and Node (module.exports).
   Current detector: step-up in corrected night inflow (STEP).
   First version (CONFIG, scoreNights): kept so its failure stays reproducible. */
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

  /* Current detector. Settings are what selectStep() picks on 2018; fixedM3h is what
     selectFixed() picks by the same rule. Both are asserted in test/step.test.js. */
  const STEP = Object.freeze({
    smoothNights: 3,     // tonight = mean of the last 3 nights
    refNights: 7,        // reference = median of the 7 nights before those
    gapNights: 0,
    tauM3h: 16,          // visit when tonight is this far above the reference
    cooldownNights: 10,  // min nights between visits (crew capacity)
    matchWindowDays: 7,  // scoring only: a hit is a leak that started 0..7 days earlier
    horizonDays: 14,     // water-at-stake horizon
    fixedM3h: 57         // baseline: visit when night inflow reaches this level
  });
  /* First night any of the dispatch rules may fire (detector warm-up). */
  const FIRST_NIGHT = STEP.smoothNights + STEP.refNights + STEP.gapNights - 1;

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

  const dayMs = 86400000;
  const dayCache = new Map();
  const toDay = d => {
    let n = dayCache.get(d);
    if (n === undefined) dayCache.set(d, n = Math.round(Date.parse(d + 'T00:00:00Z') / dayMs));
    return n;
  };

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

  const netInflow = r => +(r.p227 + r.p235 - r.pump).toFixed(2);
  const netOf = r => r.net !== undefined ? r.net : netInflow(r);

  /* [{index, value, baseline, excess, warmup}] for a nightly inflow series. */
  function stepSeries(values, cfg = STEP) {
    return values.map((_, i) => {
      const hi = i - cfg.gapNights - cfg.smoothNights + 1, lo = hi - cfg.refNights;
      if (lo < 0) return { index: i, value: values[i], baseline: null, excess: null, warmup: true };
      const value = mean(values.slice(i - cfg.smoothNights + 1, i + 1));
      const baseline = median(values.slice(lo, hi));
      return { index: i, value, baseline, excess: value - baseline, warmup: false };
    });
  }

  function detectSteps(rows, cfg = STEP) {
    const out = []; let last = -Infinity;
    for (const s of stepSeries(rows.map(netOf), cfg)) {
      if (!s.warmup && s.excess >= cfg.tauM3h && s.index - last > cfg.cooldownNights) {
        out.push({ date: rows[s.index].date, index: s.index, excessM3h: s.excess, value: s.value, baseline: s.baseline });
        last = s.index;
      }
    }
    return out;
  }

  /* Baseline rule: visit whenever night inflow is at or above a fixed level. */
  function fixedThreshold(rows, level, cfg = STEP) {
    const out = []; let last = -Infinity;
    const series = stepSeries(rows.map(netOf), cfg);
    rows.forEach((r, i) => {
      const value = netOf(r);
      if (i >= FIRST_NIGHT && value >= level && i - last > cfg.cooldownNights) {
        /* excessM3h is only used to rank this rule's visits the same way as ours. */
        out.push({ date: r.date, index: i, value, excessM3h: series[i].excess }); last = i;
      }
    });
    return out;
  }

  /* Visit queue: largest step first. Water at stake = step x 24 h x horizon, an estimate. */
  function rankByStake(alarms, cfg = STEP) {
    return alarms.map(a => ({ ...a, stakeM3: Math.max(0, a.excessM3h) * 24 * cfg.horizonDays }))
      .sort((a, b) => b.stakeM3 - a.stakeM3)
      .map((a, i) => ({ rank: i + 1, ...a }));
  }

  /* 2018 selection rule: best balance of hits and misses at the 7-day window,
     ties go to the higher threshold. Never run on the year being reported. */
  const balance = e => e.tp ? 2 * e.precision * e.recall / (e.precision + e.recall) : 0;

  function selectStep(rows, events) {
    let best = null;
    for (const smoothNights of [1, 2, 3]) for (const refNights of [7, 14, 28])
      for (const gapNights of [0, 2, 4]) for (let tauM3h = 4; tauM3h <= 20; tauM3h++) {
        const c = { ...STEP, smoothNights, refNights, gapNights, tauM3h };
        const score = balance(evaluateAlarms(detectSteps(rows, c), events, c));
        if (!best || score > best.score || (score === best.score && tauM3h > best.tauM3h))
          best = { score, smoothNights, refNights, gapNights, tauM3h };
      }
    const { score, ...pick } = best;
    return pick;
  }

  function selectFixed(rows, events) {
    let best = null;
    for (let level = 30; level <= 200; level++) {
      const score = balance(evaluateAlarms(fixedThreshold(rows, level), events, STEP));
      if (!best || score >= best.score) best = { score, level };
    }
    return best.level;
  }

  /* Seeded PRNG (mulberry32) so every chance figure is reproducible. */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* n visit dates drawn uniformly from all calendars that keep the same cooldown. */
  function randomDispatch(rows, n, random, cfg = STEP) {
    const free = rows.length - FIRST_NIGHT - cfg.cooldownNights * (n - 1);
    if (free < n) return [];
    const picked = new Set();
    while (picked.size < n) picked.add(Math.floor(random() * free));
    return [...picked].sort((a, b) => a - b).map((v, i) => {
      const index = FIRST_NIGHT + v + cfg.cooldownNights * i;
      return { date: rows[index].date, index };
    });
  }

  function chanceTest(rows, events, n, observed, { runs = 10000, seed = 1, window = STEP.matchWindowDays } = {}) {
    const random = rng(seed), cfg = { ...STEP, matchWindowDays: window };
    const hist = Array(events.length + 1).fill(0); let sum = 0, atLeast = 0;
    for (let k = 0; k < runs; k++) {
      const tp = evaluateAlarms(randomDispatch(rows, n, random), events, cfg).tp;
      hist[tp]++; sum += tp; if (tp >= observed) atLeast++;
    }
    return { runs, mean: sum / runs, atLeast, hist };
  }

  /* Stricter check: slide the real visit pattern through every offset of the year. */
  function shiftTest(rows, events, alarms, { window = STEP.matchWindowDays } = {}) {
    const cfg = { ...STEP, matchWindowDays: window }, span = rows.length - FIRST_NIGHT;
    const observed = evaluateAlarms(alarms, events, cfg).tp; let atLeast = 0, sum = 0;
    for (let k = 0; k < span; k++) {
      const moved = alarms.map(a => ({ date: rows[FIRST_NIGHT + (a.index - FIRST_NIGHT + k) % span].date }));
      const tp = evaluateAlarms(moved, events, cfg).tp;
      sum += tp; if (tp >= observed) atLeast++;
    }
    return { runs: span, mean: sum / span, atLeast, observed };
  }

  return { CONFIG, STEP, FIRST_NIGHT, median, mean, netInflow, stepSeries, detectSteps, fixedThreshold,
           rankByStake, selectStep, selectFixed, rng, randomDispatch, chanceTest, shiftTest,
           evaluateAlarms, robustZSeries, scoreNights, extractAlarms };
});
