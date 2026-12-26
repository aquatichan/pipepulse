/* What the screens show, derived from the core detector. Pure: no DOM, no network. */
(function (root, factory) {
  const P = typeof module !== 'undefined' && module.exports ? require('./lib/pipepulse.js') : root.PipePulse;
  const api = factory(P);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PipeModel = api;
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';
  const METERS = ['net', 'p227', 'p235', 'pump'];
  const CAPACITIES = [4, 8, 10, 'all'];
  const TIERS = 'Tier 1: jump of 32 m³/h or more. Tier 2: 24 or more. Tier 3: the rest.';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const nice = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const nights = n => `${n} night${n === 1 ? '' : 's'}`;
  const gap = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);

  /* ---------- scoring, once per year and rule ---------- */
  const runs = new WeakMap();
  function run(D, year, rule) {
    let cache = runs.get(D);
    if (!cache) runs.set(D, cache = {});
    const id = year + rule;
    if (cache[id]) return cache[id];
    const rows = D.years[year], events = D.events[year];
    const alarms = rule === 'step' ? P.detectSteps(rows) : P.fixedThreshold(rows, P.STEP.fixedM3h);
    const result = P.evaluateAlarms(alarms, events, P.STEP);
    const match = new Map(result.matches.map(m => [m.alarm.index, m]));
    return (cache[id] = { year, rule, rows, events, alarms, result, match, series: P.stepSeries(rows.map(r => r.net)) });
  }

  const chances = new WeakMap();
  function chance(D, rule, window = P.STEP.matchWindowDays) {
    let cache = chances.get(D);
    if (!cache) chances.set(D, cache = {});
    const id = rule + window;
    if (!cache[id]) {
      const r = run(D, '2019', rule);
      const hits = P.evaluateAlarms(r.alarms, r.events, { ...P.STEP, matchWindowDays: window }).tp;
      cache[id] = { hits, ...P.chanceTest(r.rows, r.events, r.alarms.length, hits, { window }),
                    slide: P.shiftTest(r.rows, r.events, r.alarms, { window }) };
    }
    return cache[id];
  }

  /* ---------- queue ---------- */
  const tier = step => step >= 2 * P.STEP.tauM3h ? 1 : step >= 1.5 * P.STEP.tauM3h ? 2 : 3;

  function queue(r) {
    if (r.rule === 'step') return P.rankByStake(r.alarms).map(a => ({
      rank: a.rank, date: a.date, index: a.index, stepM3h: a.excessM3h, flowM3h: a.value,
      stakeM3: a.stakeM3, tier: tier(a.excessM3h) }));
    /* Ranked by the jump, like PipePulse, so the two top-10 lists compare fairly. */
    return [...r.alarms].sort((a, b) => b.excessM3h - a.excessM3h).map((a, i) => ({
      rank: i + 1, date: a.date, index: a.index, stepM3h: a.excessM3h, flowM3h: a.value, stakeM3: null, tier: null }));
  }
  const capacities = n => CAPACITIES.filter(k => k === 'all' || k < n);
  const dispatch = (r, capacity) => queue(r).slice(0, capacity === 'all' ? undefined : capacity);
  function topHits(r, capacity) {
    const list = dispatch(r, capacity);
    return { k: list.length, hits: list.filter(v => r.match.has(v.index)).length };
  }

  /* ---------- a night, a miss, a wasted visit ---------- */
  function night(r, i) {
    const s = r.series[i], warmup = i < P.FIRST_NIGHT;
    const alarm = r.alarms.find(a => a.index === i) || null;
    const overLine = !warmup && (r.rule === 'step' ? s.excess >= P.STEP.tauM3h : r.rows[i].net >= P.STEP.fixedM3h);
    const prev = [...r.alarms].reverse().find(a => a.index < i);
    const sentOn = !alarm && prev && i - prev.index <= P.STEP.cooldownNights ? prev.date : null;
    return { date: r.rows[i].date, warmup, alarm, overLine, sentOn };
  }

  function meterChange(rows, i, meter) {
    const s = P.stepSeries(rows.map(x => x[meter]))[i];
    return s.warmup ? null : { recent: s.value, reference: s.baseline, change: s.excess };
  }

  function explainMiss(r, e) {
    if (e.zone === 'C') return { code: 'unmonitored', text:
      'It is past the pump. The pumped water is subtracted, so this leak sits outside what is watched.' };
    const start = r.rows.findIndex(x => x.date >= e.start);
    const span = r.series.slice(start, start + P.STEP.matchWindowDays + 1).filter(s => !s.warmup);
    const top = span.reduce((a, s) => Math.max(a, s.excess), -Infinity);
    if (top < P.STEP.tauM3h) return { code: 'under', text:
      `Night flow never jumped the ${P.STEP.tauM3h} m³/h needed. The largest in the 7 nights after it began was ${top.toFixed(1)}.` };
    const blocker = [...r.alarms].reverse().find(a => a.index < start && start - a.index <= P.STEP.cooldownNights);
    if (blocker) return { code: 'cooldown', text:
      `The jump reached ${top.toFixed(1)} m³/h, but a crew had gone out ${nights(start - blocker.index)} before it began, and no second visit is allowed for ${P.STEP.cooldownNights} nights.` };
    return { code: 'shared', text:
      `The jump reached ${top.toFixed(1)} m³/h, but the visit in that week was already counted for another leak.` };
  }

  function around(r, alarm) {
    const before = [...r.events].filter(e => e.start <= alarm.date).sort((a, b) => a.start < b.start ? 1 : -1)[0];
    const after = [...r.events].filter(e => e.start > alarm.date).sort((a, b) => a.start < b.start ? -1 : 1)[0];
    return { before: before ? { id: before.id, days: gap(alarm.date, before.start) } : null,
             after: after ? { id: after.id, days: gap(after.start, alarm.date) } : null };
  }

  /* ---------- the crew sheet: detector output only, never the answer key ---------- */
  function sheet(D, state) {
    const r = run(D, state.year, 'step'), row = r.rows[state.night], n = night(r, state.night);
    const change = meterChange(r.rows, state.night, state.meter);
    const caveats = [
      'Simulated benchmark (BattLeDIM L-Town, Zenodo 10.5281/zenodo.4017659, CC BY 4.0). Not a live city feed.',
      'Looking back: the queue is ranked over the whole year at once. It is not a day-by-day order.',
      'Water at stake is jump × 24 h × 14 days. It is a ranking estimate, not water saved or the chance of a leak.',
      'It does not say which pipe. A visit means: search the whole monitored zone.',
      'On 2019 it reached 9 of 19 leaks within a week. A short queue does not mean a tight network.'
    ];
    if (state.year === '2018') caveats.push('2018 was used to pick the settings, so these visits are not a test.');
    return {
      title: 'PipePulse crew dispatch sheet', year: state.year, rule: `A jump of ${P.STEP.tauM3h} m³/h or more sends a crew`,
      capacity: state.capacity, visitsRaised: r.alarms.length, tiers: TIERS,
      selected: { date: n.date, meter: state.meter, status: n.alarm ? 'visit raised' : n.warmup ? 'warm-up' : 'no visit',
                  nightFlowM3h: +row[state.meter].toFixed(1),
                  changeM3h: change ? +change.change.toFixed(1) : null },
      dispatches: dispatch(r, state.capacity).map(v => ({ rank: v.rank, date: v.date,
        stepM3h: +v.stepM3h.toFixed(1), stakeM3: Math.round(v.stakeM3), tier: v.tier })),
      caveats
    };
  }

  const toJSON = s => JSON.stringify(s, null, 2);
  const cell = v => { const t = v === null ? '' : String(v); return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  function toCSV(s) {
    const head = ['rank', 'date', 'zone', 'step_m3h', 'water_at_stake_m3', 'tier'];
    const body = s.dispatches.map(d => [d.rank, d.date, 'monitored zone', d.stepM3h, d.stakeM3, d.tier]);
    return [head, ...body, [], ...s.caveats.map(c => ['note', c])].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  function toText(s) {
    const lines = [s.title, `${s.year} | ${s.rule} | ${s.dispatches.length} of ${s.visitsRaised} visits`, ''];
    for (const d of s.dispatches)
      lines.push(`${String(d.rank).padStart(2)}. ${nice(d.date)}  step +${d.stepM3h} m³/h  ${d.stakeM3} m³ at stake  tier ${d.tier}`);
    return lines.concat('', s.tiers, '', s.caveats).join('\n') + '\n';
  }

  /* ---------- shared state ---------- */
  function defaults(D) {
    return { year: '2019', night: queue(run(D, '2019', 'step'))[0].index, meter: 'net',
             capacity: 10, revealed: false, seen: [] };
  }
  function cleanState(D, raw) {
    const s = defaults(D), v = raw && typeof raw === 'object' ? raw : {};
    if (v.year === '2018' || v.year === '2019') s.year = v.year;
    if (Number.isInteger(v.night)) s.night = Math.max(0, Math.min(D.years[s.year].length - 1, v.night));
    if (METERS.includes(v.meter)) s.meter = v.meter;
    if (CAPACITIES.includes(v.capacity)) s.capacity = v.capacity;
    if (typeof v.revealed === 'boolean') s.revealed = v.revealed;
    if (Array.isArray(v.seen)) s.seen = v.seen.filter(x => typeof x === 'string').slice(0, 10);
    return s;
  }

  return { METERS, TIERS, nice, nights, run, chance, queue, capacities, dispatch, topHits, night, meterChange,
           explainMiss, around, sheet, toJSON, toCSV, toText, defaults, cleanState };
});
