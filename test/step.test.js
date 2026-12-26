const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/lib/pipepulse.js');
global.window = global.window || {}; require('../src/lib/data.js');
const D = global.window.PIPEPULSE_DATA;

const flat = (n, v) => Array.from({ length: n }, () => v);
const rowsOf = values => values.map((v, i) => ({ date: 'd' + i, net: v }));

test('net inflow subtracts the pumped water', () => {
  assert.strictEqual(P.netInflow({ p227: 88.14, p235: 90.89, pump: 44.02 }), 135.01);
});

test('step: warmup nights have no excess and never alarm', () => {
  const s = P.stepSeries([10, 90, 90, 90, 90, 90, 90, 90, 90]);
  assert.ok(s.every(x => x.warmup && x.excess === null));
  assert.strictEqual(P.detectSteps(rowsOf([10, 90, 90, 90, 90, 90, 90, 90, 90])).length, 0);
});

test('step: flat stays silent, a sustained rise alarms within 3 nights', () => {
  assert.strictEqual(P.detectSteps(rowsOf(flat(60, 50))).length, 0);
  const alarms = P.detectSteps(rowsOf([...flat(30, 50), ...flat(30, 75)]));
  assert.ok(alarms.length >= 1);
  assert.ok(alarms[0].index >= 30 && alarms[0].index <= 32, 'index ' + alarms[0].index);
  assert.ok(alarms[0].excessM3h >= 16);
});

test('step: cooldown keeps visits more than 10 nights apart', () => {
  const ramp = Array.from({ length: 120 }, (_, i) => 50 + Math.max(0, i - 30) * 5);
  const a = P.detectSteps(rowsOf(ramp));
  assert.ok(a.length > 3);
  for (let i = 1; i < a.length; i++) assert.ok(a[i].index - a[i - 1].index > 10);
});

test('fixed threshold alarms on level, not on change', () => {
  assert.ok(P.fixedThreshold(rowsOf(flat(60, 90)), 57).length >= 4);
  assert.strictEqual(P.fixedThreshold(rowsOf(flat(60, 40)), 57).length, 0);
});

test('queue ranks by water at stake: step x 24 h x 14 d', () => {
  const q = P.rankByStake([{ date: 'a', excessM3h: 17 }, { date: 'b', excessM3h: 36 }]);
  assert.deepStrictEqual(q.map(x => x.date), ['b', 'a']);
  assert.strictEqual(q[0].rank, 1);
  assert.strictEqual(q[0].stakeM3, 36 * 24 * 14);
});

test('random dispatch dates respect count, warmup and cooldown', () => {
  const rows = rowsOf(flat(365, 50)), rng = P.rng(1);
  for (let k = 0; k < 200; k++) {
    const a = P.randomDispatch(rows, 32, rng);
    assert.strictEqual(a.length, 32);
    assert.ok(a[0].index >= P.FIRST_NIGHT && a[31].index <= 364);
    for (let i = 1; i < a.length; i++) assert.ok(a[i].index - a[i - 1].index > 10);
  }
});

test('chance test is deterministic and counts runs at or above observed', () => {
  const rows = D.years['2019'];
  const a = P.chanceTest(rows, D.events['2019'], 12, 9, { runs: 500, seed: 3 });
  const b = P.chanceTest(rows, D.events['2019'], 12, 9, { runs: 500, seed: 3 });
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.hist.reduce((x, y) => x + y, 0), 500);
  assert.strictEqual(a.atLeast, a.hist.slice(9).reduce((x, y) => x + y, 0));
});

test('frozen step settings are exactly what the 2018 search picks', () => {
  const pick = P.selectStep(D.years['2018'], D.events['2018']);
  assert.deepStrictEqual(pick, { smoothNights: 3, refNights: 7, gapNights: 0, tauM3h: 16 });
  assert.strictEqual(P.STEP.smoothNights, 3);
  assert.strictEqual(P.STEP.refNights, 7);
  assert.strictEqual(P.STEP.gapNights, 0);
  assert.strictEqual(P.STEP.tauM3h, 16);
});

test('fixed-threshold baseline is picked by the same 2018 rule', () => {
  assert.strictEqual(P.selectFixed(D.years['2018'], D.events['2018']), P.STEP.fixedM3h);
});

test('2019: 12 visits, 9 within a week of a new leak (regression)', () => {
  const al = P.detectSteps(D.years['2019']);
  const ev = P.evaluateAlarms(al, D.events['2019'], P.STEP);
  assert.strictEqual(al.length, 12);
  assert.strictEqual(ev.tp, 9);
  assert.strictEqual(ev.events, 19);
  assert.strictEqual(ev.medianDelayDays, 2);
});

test('2019: fixed threshold needs 33 visits for 15 hits', () => {
  const al = P.fixedThreshold(D.years['2019'], P.STEP.fixedM3h);
  const ev = P.evaluateAlarms(al, D.events['2019'], P.STEP);
  assert.strictEqual(al.length, 33);
  assert.strictEqual(ev.tp, 15);
});

test('2019: step detector beats random dates, fixed threshold does not', () => {
  const rows = D.years['2019'], ev = D.events['2019'];
  const ours = P.chanceTest(rows, ev, 12, 9, { runs: 4000 });
  const theirs = P.chanceTest(rows, ev, 33, 15, { runs: 4000 });
  assert.ok(ours.mean > 4.5 && ours.mean < 5.5, 'mean ' + ours.mean);
  assert.ok(ours.atLeast / 4000 < 0.03);
  assert.ok(theirs.atLeast / 4000 > 0.5);
  const slide = P.shiftTest(rows, ev, P.detectSteps(rows));
  assert.ok(slide.atLeast / slide.runs < 0.06);
});

test('first version is reproduced and is no better than random', () => {
  const rows = D.years['2019'];
  const old = P.extractAlarms(P.scoreNights(rows.map(r => ({ date: r.date, flows: { p227: r.p227, p235: r.p235 } }))));
  const ev = P.evaluateAlarms(old, D.events['2019']);
  assert.strictEqual(old.length, 16);
  assert.strictEqual(ev.tp, 12);
  const c = P.chanceTest(rows, D.events['2019'], 16, 12, { runs: 2000, window: 21 });
  assert.ok(c.mean > 12, 'random mean ' + c.mean);
});

test('dataset: 365 nights per year, 36 five-minute readings, labeled leaks', () => {
  for (const y of ['2018', '2019']) {
    assert.strictEqual(D.years[y].length, 365);
    for (const r of D.years[y]) {
      assert.strictEqual(r.clock.length, 36);
      assert.ok(Math.abs(P.mean(r.clock) - r.net) < 0.1, r.date);
    }
  }
  assert.strictEqual(D.events['2018'].length, 14);
  assert.strictEqual(D.events['2019'].length, 19);
});

test('network: every leak pipe is drawable and the unmonitored zone is marked', () => {
  const N = D.network;
  assert.strictEqual(N.pipes.length, 905 + 3);
  for (const y of ['2018', '2019']) for (const e of D.events[y]) {
    assert.ok(N.pipeIndex[e.id] !== undefined, e.id);
  }
  assert.deepStrictEqual(D.events['2019'].filter(e => e.zone === 'C').map(e => e.id).sort(), ['p277', 'p280']);
  assert.strictEqual(N.sources.length, 2);
});

test('edge cases: empty input and no alarms do not throw', () => {
  assert.deepStrictEqual(P.detectSteps([]), []);
  assert.deepStrictEqual(P.rankByStake([]), []);
  const ev = P.evaluateAlarms([], [], P.STEP);
  assert.strictEqual(ev.precision, 0);
  assert.strictEqual(ev.medianDelayDays, null);
});

/* The Limits and Proof screens state these in words, so they are locked here. */
test('claim: with 1 or 2 night smoothing it is no better than random dates', () => {
  const rows = D.years['2019'], ev = D.events['2019'];
  for (const smoothNights of [1, 2]) {
    const al = P.detectSteps(rows, { ...P.STEP, smoothNights });
    const hits = P.evaluateAlarms(al, ev, P.STEP).tp;
    const c = P.chanceTest(rows, ev, al.length, hits, { runs: 2000 });
    assert.ok(c.atLeast / c.runs > 0.2, smoothNights + ': ' + c.atLeast / c.runs);
  }
});

test('claim: at 14 and 21 nights random dates catch up', () => {
  const rows = D.years['2019'], ev = D.events['2019'];
  const al = P.detectSteps(rows);
  for (const window of [14, 21]) {
    const hits = P.evaluateAlarms(al, ev, { ...P.STEP, matchWindowDays: window }).tp;
    const c = P.chanceTest(rows, ev, al.length, hits, { runs: 2000, window });
    assert.ok(c.atLeast / c.runs > 0.2, window + ': ' + c.atLeast / c.runs);
  }
});
