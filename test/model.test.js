const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {}; require('../src/lib/data.js');
const D = global.window.PIPEPULSE_DATA;
const M = require('../src/model.js');
const Store = require('../src/store.js');
const metrics = require('../data/metrics.json');

const step = () => M.run(D, '2019', 'step');
const fixed = () => M.run(D, '2019', 'fixed');
const indexOf = date => D.years[date.slice(0, 4)].findIndex(r => r.date === date);
const state = patch => ({ ...M.defaults(D), ...patch });

test('queue: ranked by water at stake, with a stated tier', () => {
  const q = M.queue(step());
  assert.strictEqual(q.length, 12);
  assert.strictEqual(q[0].date, '2019-01-28');
  assert.strictEqual(q[0].tier, 1);
  assert.strictEqual(q[1].tier, 2);
  assert.ok(q.slice(2).every(v => v.tier === 3));
  q.forEach((v, i) => assert.strictEqual(v.rank, i + 1));
});

test('queue: a fixed level is ranked by jump, like ours, with no water at stake', () => {
  const q = M.queue(fixed());
  assert.strictEqual(q.length, 33);
  assert.strictEqual(q[0].stakeM3, null);
  for (let i = 1; i < q.length; i++) assert.ok(q[i - 1].stepM3h >= q[i].stepM3h);
});

test('capacity: truncates the real queue, never offers more than exists', () => {
  assert.deepStrictEqual(M.capacities(12), [4, 8, 10, 'all']);
  assert.deepStrictEqual(M.capacities(7), [4, 'all']);
  assert.strictEqual(M.dispatch(step(), 4).length, 4);
  assert.strictEqual(M.dispatch(step(), 'all').length, 12);
});

test('top of queue: hits come from evaluator matches', () => {
  assert.deepStrictEqual(M.topHits(step(), 4), { k: 4, hits: 3 });
  assert.deepStrictEqual(M.topHits(step(), 10), { k: 10, hits: 8 });
  assert.deepStrictEqual(M.topHits(fixed(), 10), { k: 10, hits: 6 });
  assert.deepStrictEqual(M.topHits(step(), 'all'), { k: 12, hits: 9 });
});

test('limits: the figures quoted about settings, pump and simple alarm', () => {
  assert.strictEqual(metrics.fixedLevelNightsOver2019, 365);
  assert.deepStrictEqual(metrics.pumpCheck2019.newRulePumpLeftIn, { visits: 13, hits: 9 });
  assert.deepStrictEqual(metrics.pumpCheck2019.newRuleRetunedPumpLeftIn, { visits: 19, hits: 6 });
  assert.deepStrictEqual(metrics.pumpCheck2019.firstVersionPumpSubtracted, { visits: 20, hits: 13, randomMean: 14.39 });
  const bad = metrics.sensitivity2019.filter(s => ['{"smoothNights":1}', '{"tauM3h":15}', '{"gapNights":4}', '{"cooldownNights":14}']
    .includes(JSON.stringify(s.change))).map(s => parseInt(s.randomAsGood, 10) / 100);
  assert.strictEqual(bad.length, 4);
  assert.ok(Math.min(...bad) > 26 && Math.max(...bad) < 62);
});

test('misses: every one has a reason computed from the data', () => {
  const why = Object.fromEntries(step().result.missed.map(e => [e.id, M.explainMiss(step(), e)]));
  const count = code => Object.values(why).filter(w => w.code === code).length;
  assert.strictEqual(Object.keys(why).length, 10);
  assert.deepStrictEqual([count('unmonitored'), count('under'), count('cooldown')], [2, 7, 1]);
  assert.strictEqual(why.p280.code, 'unmonitored');
  assert.match(why.p653.text, /14\.1/);
  assert.strictEqual(why.p680.code, 'cooldown');
  assert.match(why.p680.text, /2 nights before/);
});

test('wasted visits: context is the nearest labeled leak starts', () => {
  const s = step();
  assert.strictEqual(s.result.falseAlarms.length, 3);
  const near = M.around(s, s.result.falseAlarms[0]);
  assert.strictEqual(near.after.id, 'p680');
  assert.strictEqual(near.after.days, 2);
});

test('night: warm-up, visit and cooldown are distinguished', () => {
  const s = step();
  assert.strictEqual(M.night(s, 0).warmup, true);
  const alarm = M.night(s, indexOf('2019-01-28'));
  assert.ok(alarm.alarm && alarm.overLine);
  const after = M.night(s, indexOf('2019-01-29'));
  assert.strictEqual(after.alarm, null);
  assert.strictEqual(after.sentOn, '2019-01-28');
});

test('meter view: each meter has its own recent and reference level', () => {
  const rows = D.years['2019'], i = indexOf('2019-01-28');
  assert.strictEqual(M.meterChange(rows, 0, 'p227'), null);
  const net = M.meterChange(rows, i, 'net');
  assert.ok(Math.abs(net.change - 35.7) < 0.05);
  assert.ok(M.meterChange(rows, i, 'p227').recent > 0);
});

test('sheet: follows capacity and never carries the answer key', () => {
  const sheet = M.sheet(D, state({ capacity: 4 }));
  assert.strictEqual(sheet.dispatches.length, 4);
  assert.strictEqual(sheet.visitsRaised, 12);
  const all = [M.toJSON(sheet), M.toCSV(sheet), M.toText(sheet)].join('\n');
  for (const e of [...D.events['2019'], ...D.events['2018']]) assert.ok(!new RegExp(e.id + '\\b').test(all), e.id);
});

test('sheet: every format carries every caveat', () => {
  const sheet = M.sheet(D, state({ capacity: 10 }));
  const joined = sheet.caveats.join(' ');
  for (const needle of ['Simulated', 'Looking back', 'not water saved', 'which pipe']) assert.ok(joined.includes(needle), needle);
  const json = JSON.parse(M.toJSON(sheet));
  assert.deepStrictEqual(json.caveats, sheet.caveats);
  for (const c of sheet.caveats) {
    assert.ok(M.toText(sheet).includes(c), c);
    assert.ok(M.toCSV(sheet).includes(c.replace(/"/g, '""')), c);
  }
  assert.strictEqual(M.toCSV(sheet).split('\r\n').filter(l => /^\d+,/.test(l)).length, 10);
});

test('sheet: the training year says so', () => {
  const sheet = M.sheet(D, state({ year: '2018' }));
  assert.ok(sheet.caveats.some(c => /used to pick the settings/.test(c)));
});

test('state: junk falls back to defaults, valid values survive', () => {
  const d = M.defaults(D);
  assert.strictEqual(d.night, indexOf('2019-01-28'));
  assert.deepStrictEqual(M.cleanState(D, null), d);
  assert.deepStrictEqual(M.cleanState(D, { year: '1999', night: 'x', meter: 'z', capacity: 7, revealed: 'yes' }), d);
  const ok = M.cleanState(D, { year: '2018', night: 40, meter: 'p235', capacity: 8, revealed: true });
  assert.deepStrictEqual([ok.year, ok.night, ok.meter, ok.capacity, ok.revealed], ['2018', 40, 'p235', 8, true]);
  assert.strictEqual(M.cleanState(D, { night: 9999 }).night, 364);
});

test('store: persists, restores, resets and survives broken storage', () => {
  const mem = {}, storage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } };
  const a = Store.create(D, storage);
  let seen = 0;
  a.subscribe(() => seen++);
  a.set({ night: 100, capacity: 4 });
  assert.strictEqual(seen, 1);
  assert.deepStrictEqual([Store.create(D, storage).get().night, Store.create(D, storage).get().capacity], [100, 4]);
  a.reset();
  assert.deepStrictEqual(a.get(), M.defaults(D));
  storage.setItem(Store.KEY, '{broken');
  assert.deepStrictEqual(Store.create(D, storage).get(), M.defaults(D));
  const boom = () => { throw new Error('blocked'); };
  const b = Store.create(D, { getItem: boom, setItem: boom, removeItem: boom });
  b.set({ night: 3 });
  b.reset();
  assert.strictEqual(b.get().night, M.defaults(D).night);
});

test('metrics.json holds the same figures the screens compute', () => {
  const m = metrics['2019'];
  assert.deepStrictEqual([m.stepUp.precision, m.stepUp.recall], [0.75, 0.47]);
  assert.deepStrictEqual([m.fixedLevel.precision, m.fixedLevel.recall], [0.45, 0.79]);
  assert.deepStrictEqual(m.stepUp.topK, { 4: 3, 8: 6, 10: 8, 12: 9 });
  assert.strictEqual(m.fixedLevel.topK['10'], M.topHits(fixed(), 10).hits);
  assert.deepStrictEqual(m.stepUp.delaysDays, step().result.matches.map(x => x.delayDays));
});
