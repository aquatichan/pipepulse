/* Recompute every headline metric from src/data.js using src/pipepulse.js.
   Writes data/metrics.json. Threshold was frozen on 2018; 2019 is held out. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = {}; require(path.join(ROOT, 'src/data.js'));
const P = require(path.join(ROOT, 'src/pipepulse.js'));
const D = global.window.PIPEPULSE_DATA;
function run(year) {
  const rows = D.years[year], scored = P.scoreNights(rows), alarms = P.extractAlarms(scored);
  const ev = P.evaluateAlarms(alarms, D.events[year]);
  // Naive baseline: fixed raw total-night-flow threshold 135 m3/h (best-F1 on 2018),
  // same 10-night cooldown; precision@k ranks it by raw flow (rankQueue is
  // monotone in raw flow here since z = excess = total flow).
  const naiveScored = rows.map((r, i) => ({ date: r.date, index: i, warmup: false,
    district: 'total', z: r.flows.p227 + r.flows.p235, excess: r.flows.p227 + r.flows.p235 }));
  const naiveAlarms = P.extractAlarms(naiveScored, { ...P.CONFIG, alarmThresholdZ: 135 });
  const naiveEv = P.evaluateAlarms(naiveAlarms, D.events[year]);
  const slim = e => ({ alarms: e.alarms, events: e.events, tp: e.tp, fp: e.fp,
    precision: +e.precision.toFixed(3), recall: +e.recall.toFixed(3), medianDelayDays: e.medianDelayDays });
  return { pipepulse: { ...slim(ev), precisionAt10: P.precisionAtK(alarms, D.events[year], 10),
                        queue: P.rankQueue(alarms).map(q => ({ rank: q.rank, date: q.date, district: q.district,
                          z: +q.z.toFixed(2), excessM3h: +q.excessM3h.toFixed(1),
                          expectedSavedM3: Math.round(q.expectedSavedM3), priority: q.priority })) },
           naiveFixedThreshold: { ...slim(naiveEv), precisionAt10: P.precisionAtK(naiveAlarms, D.events[year], 10) },
           missedEvents: ev.missed, falseAlarmDates: ev.falseAlarms.map(a => a.date) };
}
const out = { generatedFrom: 'src/data.js via scripts/evaluate.js', config: P.CONFIG,
              protocol: 'Detector config + z>=1.5 frozen on 2018 (max event-F1); applied unchanged to held-out 2019. Alarm = detection if labeled leak started 0-21d earlier; each leak matched once; 10-night cooldown.',
              '2018_train': run('2018'), '2019_heldout': run('2019') };
fs.writeFileSync(path.join(ROOT, 'data/metrics.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ '2018': out['2018_train'].pipepulse, '2019': out['2019_heldout'].pipepulse,
  naive2019: out['2019_heldout'].naiveFixedThreshold }, null, 1));
