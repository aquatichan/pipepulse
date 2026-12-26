const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const P = require('../src/lib/pipepulse.js');
global.window = {}; require('../src/lib/data.js');
const D = global.window.PIPEPULSE_DATA;

test('median / mean basics', () => {
  assert.strictEqual(P.median([3, 1, 2]), 2);
  assert.strictEqual(P.median([1, 2, 3, 4]), 2.5);
  assert.strictEqual(P.mean([2, 4]), 3);
});

test('robust z: flat series stays ~0, step leak alarms', () => {
  const flat = Array(60).fill(50);
  assert.ok(P.robustZSeries(flat).every(s => Math.abs(s.z) < 0.01));
  const leaky = [...Array(40).fill(50), ...Array(20).fill(75)];
  const scored = P.scoreNights(leaky.map((v, i) => ({ date: 'd' + i, flows: { A: v } })));
  const alarms = P.extractAlarms(scored);
  assert.ok(alarms.length >= 1 && alarms[0].index >= 40 && alarms[0].index <= 45);
});

test('warmup nights never alarm', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ date: 'd' + i, flows: { A: 50 + i * 20 } }));
  assert.strictEqual(P.extractAlarms(P.scoreNights(rows)).length, 0);
});

test('cooldown enforces crew capacity', () => {
  const rows = Array.from({ length: 120 }, (_, i) =>
    ({ date: 'd' + i, flows: { A: i < 40 ? 50 : 50 + (i - 39) * 3 } }));
  const alarms = P.extractAlarms(P.scoreNights(rows));
  for (let i = 1; i < alarms.length; i++)
    assert.ok(alarms[i].index - alarms[i - 1].index > P.CONFIG.cooldownNights);
});

test('evaluateAlarms: matching window, single-match, delay', () => {
  const ev = P.evaluateAlarms(
    [{ date: '2019-01-10', z: 2 }, { date: '2019-01-12', z: 2 }, { date: '2019-03-01', z: 2 }],
    [{ id: 'p1', start: '2019-01-08' }, { id: 'p2', start: '2019-02-01' }]);
  assert.strictEqual(ev.tp, 1); assert.strictEqual(ev.fp, 2);
  assert.strictEqual(ev.matches[0].delayDays, 2);
  assert.strictEqual(ev.missed[0].id, 'p2');
});

test('first version on 2019 (regression, kept to show it was no better than chance)', () => {
  const alarms = P.extractAlarms(P.scoreNights(D.years['2019'].map(r => ({ date: r.date, flows: { p227: r.p227, p235: r.p235 } }))));
  const ev = P.evaluateAlarms(alarms, D.events['2019']);
  assert.strictEqual(ev.alarms, 16); assert.strictEqual(ev.tp, 12); assert.strictEqual(ev.fp, 4);
  assert.strictEqual(ev.events, 19); assert.strictEqual(ev.medianDelayDays, 4);
});

test('first version on 2018', () => {
  const alarms = P.extractAlarms(P.scoreNights(D.years['2018'].map(r => ({ date: r.date, flows: { p227: r.p227, p235: r.p235 } }))));
  const ev = P.evaluateAlarms(alarms, D.events['2018']);
  assert.strictEqual(ev.tp, 10); assert.strictEqual(ev.fp, 2); assert.strictEqual(ev.events, 14);
});

test('first version dataset shape: 365 nights/year, 14 + 19 labeled leak starts', () => {
  assert.strictEqual(D.years['2018'].length, 365);
  assert.strictEqual(D.years['2019'].length, 365);
  assert.strictEqual(D.events['2018'].length, 14);
  assert.strictEqual(D.events['2019'].length, 19);
});
