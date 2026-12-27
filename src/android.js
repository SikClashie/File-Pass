'use strict';
// android: dieselbe schnittstelle window.api wie preload.js, nur über die brücke FP der android-app (android/app/src/main/java/.../Bruecke.java).
// unter electron gibt es window.api schon, dann tut diese datei nichts
(() => {
  if (window.api || !window.FP) return;
  let n = 0; const wait = new Map(), ears = {};
  window.__fp = {
    done(id, r) { const w = wait.get(id); if (!w) return; wait.delete(id); if (r.error) w[1](new Error(r.error)); else w[0](r.ok); },
    emit(name, v) { for (const f of ears[name] || []) f(v); },
    // zurück-taste des geräts: wirkt wie esc. gibt es nichts mehr zurückzunehmen, geht die app in den hintergrund
    back() { if (window.fpIdle?.()) return 'raus'; const t = document.activeElement || document.body; t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return 'drin'; },
  };
  const call = name => arg => new Promise((res, rej) => { const id = ++n; wait.set(id, [res, rej]); FP.call(id, name, JSON.stringify(arg ?? null)); });
  const api = {};
  for (const k of ['home', 'list', 'unwatch', 'text', 'drop', 'cancel', 'mkdir', 'rename', 'open', 'reveal', 'settings', 'visit', 'peek', 'fullsoon', 'night', 'tongue', 'search', 'unsearch', 'kofi', 'full']) api[k] = call(k);
  for (const k of ['progress', 'changed', 'back', 'unfull', 'found']) api['on' + k] = fn => (ears[k] ??= []).push(fn);
  api.win = false; api.android = true;
  api.dm = location.origin + '/dm/'; // ersatz für das dm://-schema, die app liefert unter dieser adresse vorschaubilder und medien
  document.documentElement.classList.add('android');
  window.api = api;
})();
