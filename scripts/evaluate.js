/* Recompute every number shown on the site from src/lib/data.js. Writes data/metrics.json. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = {}; require(path.join(ROOT, 'src/lib/data.js'));
const P = require(path.join(ROOT, 'src/lib/pipepulse.js'));
const D = global.window.PIPEPULSE_DATA;

function score(rows, events, alarms) {
  const windows = {};
  for (const w of [7, 14, 21]) {
    const e = P.evaluateAlarms(alarms, events, { ...P.STEP, matchWindowDays: w });
    const c = P.chanceTest(rows, events, alarms.length, e.tp, { window: w });
    const s = P.shiftTest(rows, events, alarms, { window: w });
    windows[w + 'd'] = { hits: e.tp, randomMean: +c.mean.toFixed(2), randomAsGood: c.atLeast + '/' + c.runs,
                         slidAsGood: s.atLeast + '/' + s.runs, medianDelayDays: e.medianDelayDays };
  }
  const main = P.evaluateAlarms(alarms, events, P.STEP);
  /* Top of queue: how many of the first k visits found a new leak (looking back over the year). */
  const hit = new Set(main.matches.map(m => m.alarm.index));
  /* Both rules are ranked by the jump, so their top-k lists compare fairly. */
  const queue = [...alarms].sort((a, b) => b.excessM3h - a.excessM3h);
  const topK = {};
  for (const k of [4, 8, 10, alarms.length]) if (k <= alarms.length) topK[k] = queue.slice(0, k).filter(a => hit.has(a.index)).length;
  return { visits: alarms.length, leaks: events.length, hits: main.tp,
           precision: +main.precision.toFixed(2), recall: +main.recall.toFixed(2), topK,
           delaysDays: main.matches.map(m => m.delayDays), missed: main.missed.map(m => m.id), windows };
}

const out = {
  generatedFrom: 'src/lib/data.js via scripts/evaluate.js',
  feature: D.feature,
  settings: P.STEP,
  protocol: 'Settings are picked on 2018 by selectStep()/selectFixed(). A hit is a labeled leak that started 0-7 days before a visit, each leak once. 2019 had been scored by the first version before the pump correction, so it is not a pristine held-out year.',
  smoothingSensitivity2019: [1, 2, 3].map(smoothNights => {
    const al = P.detectSteps(D.years['2019'], { ...P.STEP, smoothNights });
    const e = P.evaluateAlarms(al, D.events['2019'], P.STEP);
    const c = P.chanceTest(D.years['2019'], D.events['2019'], al.length, e.tp);
    return { smoothNights, visits: al.length, hits: e.tp, randomMean: +c.mean.toFixed(2), randomAsGood: c.atLeast + '/' + c.runs };
  })
};
/* One setting changed at a time: how often do random dates do as well? */
const rows19 = D.years['2019'], events19 = D.events['2019'];
out.sensitivity2019 = [{}, { smoothNights: 1 }, { smoothNights: 2 }, { tauM3h: 15 }, { tauM3h: 17 }, { gapNights: 4 },
  { cooldownNights: 14 }, { refNights: 14 }, { refNights: 28 }].map(change => {
  const cfg = { ...P.STEP, ...change }, al = P.detectSteps(rows19, cfg), hits = P.evaluateAlarms(al, events19, cfg).tp;
  const random = P.rng(1); let asGood = 0;
  for (let k = 0; k < 10000; k++) if (P.evaluateAlarms(P.randomDispatch(rows19, al.length, random, cfg), events19, cfg).tp >= hits) asGood++;
  return { change, visits: al.length, hits, randomAsGood: asGood + '/10000' };
});
/* What subtracting the pumped water does and does not do. */
const unpumped = y => D.years[y].map(r => ({ date: r.date, net: +(r.p227 + r.p235).toFixed(2) }));
const scoreWith = (cfg, rows) => { const al = P.detectSteps(rows, cfg); return { visits: al.length, hits: P.evaluateAlarms(al, events19, cfg).tp }; };
const retuned = { ...P.STEP, ...P.selectStep(unpumped('2018'), D.events['2018']) };
const oldNet = P.extractAlarms(P.scoreNights(rows19.map(r => ({ date: r.date, flows: { n: r.net } }))));
const oldNetHits = P.evaluateAlarms(oldNet, events19).tp;
out.pumpCheck2019 = {
  newRulePumpLeftIn: scoreWith(P.STEP, unpumped('2019')),
  newRuleRetunedPumpLeftIn: scoreWith(retuned, unpumped('2019')),
  firstVersionPumpSubtracted: { visits: oldNet.length, hits: oldNetHits,
    randomMean: +P.chanceTest(rows19, events19, oldNet.length, oldNetHits, { window: 21 }).mean.toFixed(2) }
};
/* The simple alarm: how many nights are over its level. */
out.fixedLevelNightsOver2019 = rows19.filter(r => r.net >= P.STEP.fixedM3h).length;
for (const y of ['2018', '2019']) {
  const rows = D.years[y], events = D.events[y];
  const alarms = P.detectSteps(rows);
  out[y] = { stepUp: score(rows, events, alarms),
             fixedLevel: score(rows, events, P.fixedThreshold(rows, P.STEP.fixedM3h)),
             queue: P.rankByStake(alarms).map(a => ({ rank: a.rank, date: a.date,
               stepM3h: +a.excessM3h.toFixed(1), stakeM3: Math.round(a.stakeM3) })) };
}
const old = P.extractAlarms(P.scoreNights(D.years['2019'].map(r => ({ date: r.date, flows: { p227: r.p227, p235: r.p235 } }))));
const oldHits = P.evaluateAlarms(old, D.events['2019']).tp;
const oldChance = P.chanceTest(D.years['2019'], D.events['2019'], old.length, oldHits, { window: 21 });
out.firstVersion2019 = { note: 'pump not subtracted, 21-day window', visits: old.length, hits: oldHits,
                         randomMean: +oldChance.mean.toFixed(2), randomAsGood: oldChance.atLeast + '/' + oldChance.runs };
fs.writeFileSync(path.join(ROOT, 'data/metrics.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ stepUp2019: out['2019'].stepUp, fixed2019: out['2019'].fixedLevel,
  smoothing: out.smoothingSensitivity2019, firstVersion2019: out.firstVersion2019 }));
