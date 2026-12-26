/* The takeaway: a crew sheet that stays honest when photographed on its own. */
window.PipePages.export = function (ctx) {
  const { D, M, U, store } = ctx;
  let root;
  const el = s => U.$(root, s);
  const METER = { net: 'watched inflow', p227: 'supply meter 1', p235: 'supply meter 2', pump: 'the pump' };

  function save(kind) {
    const sheet = M.sheet(D, store.get());
    const [text, type] = { csv: [M.toCSV(sheet), 'text/csv'], json: [M.toJSON(sheet), 'application/json'],
                           txt: [M.toText(sheet), 'text/plain'] }[kind];
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `pipepulse-dispatch-${sheet.year}-${sheet.dispatches.length}-visits.${kind}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    el('[data-saved]').textContent = `Saved ${a.download}`;
  }

  return {
    title: 'Crew sheet',
    html: `
      <div class="pagehead">
        <h1>The sheet a crew takes with them.</h1>
        <div class="seg" role="group" aria-label="Crew capacity" data-caps></div>
      </div>
      <div class="actions">
        <button type="button" class="primary" data-print>Print or save as PDF</button>
      </div>
      <details><summary>Download as a file</summary><div class="actions">
        <button type="button" data-save="csv">Download CSV</button>
        <button type="button" data-save="json">Download JSON</button>
        <button type="button" data-save="txt">Download text</button>
      </div></details>
      <p class="hint" data-saved aria-live="polite"></p>
      <div class="sheet" id="sheet"></div>`,
    init(node) {
      root = node;
      el('[data-print]').addEventListener('click', () => window.print());
      U.$$(root, '[data-save]').forEach(b => b.addEventListener('click', () => save(b.dataset.save)));
      el('[data-caps]').addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        store.set({ capacity: b.dataset.cap === 'all' ? 'all' : +b.dataset.cap });
        el(`[data-cap="${b.dataset.cap}"]`).focus({ preventScroll: true });
      });
    },
    enter() { document.body.dataset.state = 'calm'; el('[data-saved]').textContent = ''; },
    render(s) {
      const sheet = M.sheet(D, s), x = sheet.selected;
      el('[data-caps]').innerHTML = M.capacities(sheet.visitsRaised).map(k =>
        `<button type="button" data-cap="${k}" aria-pressed="${k === s.capacity}">${k === 'all' ? 'All ' + sheet.visitsRaised : k + ' visits'}</button>`).join('');
      el('#sheet').innerHTML = `
        <h2>${sheet.title}</h2>
        <p class="meta">${sheet.year} simulated year | ${sheet.rule} | ${sheet.dispatches.length} of ${sheet.visitsRaised} visits</p>
        <div class="scroll"><table><thead><tr><th scope="col">Rank</th><th scope="col">Visit date</th><th scope="col">Where</th><th scope="col">Jump, m³/h</th><th scope="col">Water at stake, m³</th><th scope="col">Tier (1 = biggest jump)</th></tr></thead>
          <tbody>${sheet.dispatches.map(d => `<tr><td>${d.rank}</td><td>${M.nice(d.date)}</td><td>whole monitored zone</td><td>+${d.stepM3h}</td><td>${U.num(d.stakeM3)}</td><td>${d.tier}</td></tr>`).join('')}</tbody></table></div>
        <p class="meta">${sheet.tiers}</p>
        <p class="meta">Night selected in Night by night: ${M.nice(x.date)}, ${METER[x.meter]} at ${x.nightFlowM3h} m³/h, ${x.status}.</p>
        <ul class="caveats">${sheet.caveats.map(c => `<li>${c}</li>`).join('')}</ul>`;
    },
    draw() {}
  };
};
