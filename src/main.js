/* Router, page mounting, keyboard, reset and the judge tour. */
(function () {
  'use strict';
  const P = window.PipePulse, D = window.PIPEPULSE_DATA, M = window.PipeModel, U = window.PipeUI;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  if (!P || !D || !D.years || !D.network) { $('#fail').hidden = false; $('#page').hidden = true; return; }

  const ORDER = ['mission', 'operate', 'naive', 'proof', 'missed', 'method', 'export'];
  let storage = null;
  try { storage = window.localStorage; } catch (e) { /* blocked: the store just forgets */ }
  const store = window.PipeStore.create(D, storage);
  const ctx = { D, M, U, P, store, go: name => { location.hash = '#/' + name; } };

  const pages = {}, roots = {};
  let current = null;
  for (const name of ORDER) {
    const page = window.PipePages[name](ctx), section = document.createElement('section');
    section.className = 'screen ' + name; section.hidden = true; section.innerHTML = page.html;
    section.setAttribute('aria-label', page.title);
    $('#page').appendChild(section);
    pages[name] = page; roots[name] = section;
  }
  /* Canvases need layout before pages bind to them, so init runs on first visit. */
  const ready = new Set();

  /* "#/operate?night=2019-01-28&cap=8" lands on an exact state. */
  function parse() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
    const q = new URLSearchParams(query || ''), patch = {};
    const date = q.get('night');
    if (date) {
      const year = date.slice(0, 4), i = D.years[year] ? D.years[year].findIndex(r => r.date === date) : -1;
      if (i >= 0) { patch.year = year; patch.night = i; }
    }
    if (q.get('cap')) patch.capacity = q.get('cap') === 'all' ? 'all' : +q.get('cap');
    return { name: ORDER.includes(path) ? path : 'mission', patch };
  }

  function mark() {
    const seen = store.get().seen;
    $$('.top nav a').forEach(a => {
      const name = a.dataset.page;
      if (name === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      a.classList.toggle('seen', seen.includes(name));
    });
  }

  function show() {
    const { name, patch } = parse();
    const changed = name !== current;
    if (changed && current && pages[current].leave) pages[current].leave();
    current = name;
    for (const n of ORDER) roots[n].hidden = n !== name;
    document.title = `${pages[name].title} | PipePulse`;
    if (!ready.has(name)) { pages[name].init(roots[name]); ready.add(name); }
    const seen = store.get().seen;
    if (pages[name].enter) pages[name].enter();
    if (changed) window.scrollTo(0, 0);
    /* set() notifies, and the listener renders the current page. */
    store.set({ ...patch, seen: seen.includes(name) ? seen : [...seen, name] });
    mark();
  }

  store.subscribe(state => { if (current && ready.has(current)) { pages[current].render(state); mark(); } });
  window.addEventListener('hashchange', show);
  window.addEventListener('resize', () => { if (current) pages[current].draw(); });
  /* Canvas colors follow the page state, so repaint once the color change ends. */
  document.body.addEventListener('transitionend', e => {
    if (e.target === document.body && e.propertyName === 'background-color') pages[current].draw();
  });

  $('.skip').addEventListener('click', e => { e.preventDefault(); $('#page').focus(); });
  $('[data-reset]').addEventListener('click', () => {
    tour.stop(); store.reset(); location.hash = '#/mission';
    if (current === 'mission') show();
  });

  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') return tour.stop();
    const t = e.target, typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA';
    if (/^[1-7]$/.test(e.key) && !typing) { ctx.go(ORDER[+e.key - 1]); return; }
    /* Focused controls keep their own space and arrow behavior. */
    if (typing || (e.key === ' ' && t.closest('button, a, summary'))) return;
    const page = pages[current];
    if (page.key && page.key(e)) e.preventDefault();
  });

  /* ---------- judge tour: walks the demo path with captions ---------- */
  const tour = (function () {
    const bar = $('.tour'), caption = bar.querySelector('[data-caption]'), count = bar.querySelector('[data-step]');
    const pauseBtn = bar.querySelector('[data-pause]');
    const r = M.run(D, '2019', 'step'), f = M.run(D, '2019', 'fixed');
    const n = r.alarms.length, rand = M.chance(D, 'step'), top = M.topHits(r, 10);
    const first = M.queue(r)[0].index;
    const steps = [
      ['mission', `PipePulse tells a water crew when to go looking for a leak. In a simulated 2019, ${r.result.tp} of ${n} visits came within a week of a new leak. Random dates manage ${rand.mean.toFixed(0)}.`,
        () => store.set({ year: '2019', revealed: false, capacity: 'all' })],
      ['operate', 'Each night counts water flowing in from 2 to 5 a.m. A jump of 16 cubic metres an hour over the week before sends a crew.',
        () => { store.set({ year: '2019', night: first - 10, meter: 'net', capacity: 'all' }); pages.operate.play(350); }],
      ['operate', 'A crew can only do so much. Keep 10 visits, ordered by water at stake: an estimate, not water saved.',
        () => store.set({ night: first, capacity: 10 })],
      ['naive', `A simple fixed-level alarm finds more leaks, ${f.result.tp}, but only by visiting ${f.alarms.length} times, every 11th night. Random dates do about as well.`,
        () => later(() => pages.naive.set('fixed'), 1500)],
      ['proof', `Answers hidden, then shown: ${top.hits} of the top ${top.k} were real. Settings were picked on 2018.`,
        () => { store.set({ capacity: 10, revealed: false }); later(() => store.set({ revealed: true }), 2500); }],
      ['missed', `It misses ${r.result.missed.length} of ${r.events.length} leaks in their first week and wastes ${r.result.falseAlarms.length} visits. Pressure sensors are not used.`, () => {}],
      ['export', 'The crew takes a sheet with the queue and its limits printed on it.', () => {}]
    ];
    const HOLD = 14000;
    let at = -1, timer = null, pending = null, paused = false;

    function later(fn, ms) { clearTimeout(pending); pending = setTimeout(fn, U.still() ? 0 : ms); }
    function schedule() {
      clearTimeout(timer);
      if (!paused && at < steps.length - 1) timer = setTimeout(() => go(at + 1), HOLD);
      pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    }
    function go(i) {
      at = Math.max(0, Math.min(steps.length - 1, i));
      clearTimeout(pending);
      if (current === 'operate') pages.operate.leave();
      const [name, text, act] = steps[at];
      if (location.hash !== '#/' + name) location.hash = '#/' + name;
      /* Wait for the router before acting on the new page. */
      setTimeout(() => { if (at === i) { act(); if (paused && name === 'operate') pages.operate.leave(); } }, 60);
      caption.textContent = text;
      count.textContent = `${at + 1} of ${steps.length}`;
      bar.querySelector('[data-back]').disabled = at === 0;
      bar.querySelector('[data-forward]').disabled = at === steps.length - 1;
      bar.hidden = false; document.body.classList.add('touring');
      schedule();
    }
    function stop() {
      clearTimeout(timer); clearTimeout(pending); at = -1;
      if (current === 'operate') pages.operate.leave();
      bar.hidden = true; document.body.classList.remove('touring');
    }
    bar.querySelector('[data-back]').addEventListener('click', () => go(at - 1));
    bar.querySelector('[data-forward]').addEventListener('click', () => go(at + 1));
    bar.querySelector('[data-end]').addEventListener('click', stop);
    pauseBtn.addEventListener('click', () => { paused = !paused; if (paused && current === 'operate') pages.operate.leave(); schedule(); });
    return { start() { paused = U.still(); go(0); }, stop };
  })();
  ctx.tour = tour;
  $('.top [data-tour]').addEventListener('click', () => tour.start());

  /* Flowing lines. Off for reduced motion and hidden tabs. */
  let last = 0;
  (function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    if (current && pages[current].frame && ready.has(current) && !U.still() && !document.hidden) pages[current].frame(dt);
    requestAnimationFrame(frame);
  })(0);

  show();
})();
