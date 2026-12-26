/* One state shared by every page, saved in this browser. */
(function (root, factory) {
  const M = typeof module !== 'undefined' && module.exports ? require('./model.js') : root.PipeModel;
  const api = factory(M);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PipeStore = api;
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const KEY = 'pipepulse.v2';

  /* Storage can be missing or blocked (private mode, file://). The app then just forgets. */
  function create(D, storage) {
    const listeners = [];
    let state;
    try { state = M.cleanState(D, JSON.parse(storage.getItem(KEY))); } catch (e) { state = M.defaults(D); }
    const emit = () => listeners.forEach(fn => fn(state));
    return {
      get: () => state,
      set(patch) {
        state = M.cleanState(D, { ...state, ...patch });
        try { storage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* not saved */ }
        emit();
      },
      reset() {
        state = M.defaults(D);
        try { storage.removeItem(KEY); } catch (e) { /* nothing saved */ }
        emit();
      },
      subscribe(fn) { listeners.push(fn); }
    };
  }
  return { KEY, create };
});
