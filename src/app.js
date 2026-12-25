(function () {
  'use strict';
  const P = window.PipePulse, D = window.PIPEPULSE_DATA;
  const $ = s => document.querySelector(s);
  let view = '2019';

  function metricCards(cards) {
    $('#metrics').innerHTML = cards.map(c =>
      `<div class="metric"><b>${c[0]}</b><span>${c[1]}</span></div>`).join('');
  }
  function drawChart(rows, alarms, events) {
    const cv = $('#chart'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, pad = 44;
    const totals = rows.map(r => Object.values(r.flows).reduce((a, b) => a + b, 0));
    const max = Math.max(...totals) * 1.08, min = Math.min(...totals) * 0.85;
    const x = i => pad + i / (rows.length - 1) * (W - pad - 12);
    const y = v => H - 30 - (v - min) / (max - min) * (H - 60);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#24334f'; ctx.fillStyle = '#9db0cc'; ctx.font = '12px system-ui';
    for (let g = 0; g <= 4; g++) { const v = min + (max - min) * g / 4;
      ctx.beginPath(); ctx.moveTo(pad, y(v)); ctx.lineTo(W - 12, y(v)); ctx.stroke();
      ctx.fillText(Math.round(v), 8, y(v) + 4); }
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6; ctx.beginPath();
    totals.forEach((v, i) => i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))); ctx.stroke();
    if ($('#showLabels').checked && events) for (const e of events) {
      const i = rows.findIndex(r => r.date >= e.start); if (i < 0) continue;
      ctx.strokeStyle = 'rgba(248,113,113,.55)'; ctx.beginPath();
      ctx.moveTo(x(i), 14); ctx.lineTo(x(i), H - 30); ctx.stroke(); }
    ctx.fillStyle = '#fbbf24';
    for (const a of alarms) { ctx.beginPath();
      ctx.arc(x(a.index), y(totals[a.index]), 5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#9db0cc';
    ctx.fillText(rows[0].date, pad, H - 10);
    const last = rows[rows.length - 1].date;
    ctx.fillText(last, W - 12 - ctx.measureText(last).width, H - 10);
  }
  function renderQueue(queue, truthByDate) {
    $('#queue tbody').innerHTML = queue.map(q => `<tr>
      <td>${q.rank}</td><td>${q.date}</td><td>${q.district}</td><td>${q.z.toFixed(2)}</td>
      <td>${q.excessM3h.toFixed(1)}</td>
      <td>${Math.round(q.expectedSavedM3).toLocaleString()} m³ (${Math.round(q.expectedSavedGal).toLocaleString()} gal)</td>
      <td class="${q.priority.slice(0, 2).toLowerCase()}">${q.priority}</td>
      <td>${truthByDate ? truthByDate(q) : '—'}</td></tr>`).join('') ||
      '<tr><td colspan="8">No alarms above threshold.</td></tr>';
  }
  function renderYear(year) {
    const rows = D.years[year], scored = P.scoreNights(rows),
          alarms = P.extractAlarms(scored), queue = P.rankQueue(alarms),
          ev = P.evaluateAlarms(alarms, D.events[year]),
          p10 = P.precisionAtK(alarms, D.events[year], 10);
    const hitDates = new Map(ev.matches.map(m => [m.alarm.date, m]));
    $('#chartTitle').textContent = `BattLeDIM L-Town ${year} — night flow (02:00–05:00 mean, m³/h)`;
    metricCards([
      [`${ev.tp}/${ev.alarms}`, `alarms that were real new leaks (precision ${(ev.precision * 100).toFixed(0)}%)`],
      [`${ev.tp}/${ev.events}`, `labeled leaks detected (recall ${(ev.recall * 100).toFixed(0)}%)`],
      [`${p10.tp}/10`, 'precision@10 in ranked queue, retrospective (naive fixed threshold: 4/10 in 2019)'],
      [`${ev.medianDelayDays} d`, 'median detection delay after leak start'],
      [`${ev.alarms}/yr`, 'dispatch alarms (crew load; naive threshold: 28/yr in 2019)']
    ]);
    drawChart(rows, alarms, D.events[year]);
    const showTruth = $('#showLabels').checked;
    $('#truthHead').textContent = showTruth ? 'Ground truth (post-hoc)' : 'Ground truth (hidden)';
    renderQueue(queue, q => !showTruth ? 'hidden — toggle labels on to reveal'
      : hitDates.has(q.date)
      ? `<span class="hit">leak ${hitDates.get(q.date).event.id}, +${hitDates.get(q.date).delayDays}d</span>`
      : '<span class="miss">no new leak in prior 21d</span>');
  }
  function renderSim() {
    const { rows, injected } = P.simulateDistricts(42, 90);
    const scored = P.scoreNights(rows), alarms = P.extractAlarms(scored), queue = P.rankQueue(alarms);
    $('#chartTitle').textContent = 'SYNTHETIC demo — invented districts, injected leaks (not validation data)';
    metricCards([
      ['SYNTHETIC', 'this view is a simulator for the deployment story — no claim rests on it'],
      [`${alarms.length}`, 'alarms over 90 simulated nights'],
      [injected.map(i => `${i.district} @night ${i.leakNight}`).join(' · '), 'injected leaks (ground truth of the sim)']
    ]);
    drawChart(rows, alarms, null);
    renderQueue(queue, null);
  }
  function render() { view === 'sim' ? renderSim() : renderYear(view); }
  document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); view = b.dataset.view; render();
  }));
  $('#showLabels').addEventListener('change', render);
  render();
})();
