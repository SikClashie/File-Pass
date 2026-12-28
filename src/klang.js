'use strict';
// Bedientöne. Alles wird im Programm erzeugt, es gibt keine Tondateien.
// ein ton je anlass: kommen in einem zug mehrere zusammen (klick, tafel zu, ordner auf), klingt nur der wichtigste
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16], tune = (f, n) => f * 2 ** (PENTA[Math.max(0, Math.min(PENTA.length - 1, n || 0))] / 12);
function beep(c, out, t, { f, to = f, d = .06, g = .05, type = 'sine', a = .003 }) {
  const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(g / 1000, t + d); v.gain.linearRampToValueAtTime(0, t + d + .005); o.connect(v).connect(out); o.start(t); o.stop(t + d + .01);
}
const DRIVE = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.4)); // sättigung, macht den synth rau
function syn(c, out, t, { f, to = f, d = .2, g = .06, cut = [1400, 200], q = 5, det = 9, a = .006, type = 'sawtooth' }) { // düsterer grundklang: zwei verstimmte sägezähne durch ein zufallendes filter
  const n = c.createBiquadFilter(), s = c.createWaveShaper(), v = c.createGain(); n.type = 'lowpass'; n.Q.value = q; n.frequency.setValueAtTime(cut[0], t); n.frequency.exponentialRampToValueAtTime(cut[1], t + d); s.curve = DRIVE;
  for (const k of [-det, det]) { const o = c.createOscillator(), h = c.createGain(); h.gain.value = .3; o.type = type; o.detune.value = k; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(h).connect(n); o.start(t); o.stop(t + d + .02); }
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.setValueAtTime(g, t + Math.max(a, d * .25)); v.gain.exponentialRampToValueAtTime(g / 1000, t + d); v.gain.linearRampToValueAtTime(0, t + d + .01); n.connect(s).connect(v).connect(out);
}
function metal(c, out, t, { f, r = 1.41, ix = 2, d = .08, g = .04 }) { // metallisches piepen: ein ton verbiegt den anderen
  const o = c.createOscillator(), m = c.createOscillator(), k = c.createGain(), v = c.createGain(); o.frequency.value = f; m.frequency.value = f * r; k.gain.setValueAtTime(f * ix, t); k.gain.exponentialRampToValueAtTime(f * .02, t + d);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .002); v.gain.exponentialRampToValueAtTime(g / 1000, t + d); v.gain.linearRampToValueAtTime(0, t + d + .005); m.connect(k).connect(o.frequency); o.connect(v).connect(out); for (const x of [o, m]) { x.start(t); x.stop(t + d + .01); }
}
function hold(c, out, t, { f, d = .03, g = .02 }) { // gerade durchgehaltener piepton mit harten kanten. f: teiltöne, jeder etwas leiser
  const v = c.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .0012); v.gain.setValueAtTime(g, t + d - .002); v.gain.linearRampToValueAtTime(0, t + d); v.connect(out);
  f.forEach((x, i) => { const o = c.createOscillator(), h = c.createGain(); o.frequency.value = x; h.gain.value = .75 ** i; o.connect(h).connect(v); o.start(t); o.stop(t + d + .005); });
}
function readout(c, out, t, { f, to = f, n = 8, gap = .028, g = .02 }) { // auslesen: ein stehender ton, der bei jedem schritt von oben hereinschnappt
  const v = c.createGain(), end = t + n * gap; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .003); v.gain.setValueAtTime(g, end - .006); v.gain.linearRampToValueAtTime(0, end); v.connect(out);
  for (const [k, amp] of [[1, 1], [3, .3]]) { const o = c.createOscillator(), h = c.createGain(); h.gain.value = amp; for (let i = 0; i < n; i++) { const at = t + i * gap, x = f * (to / f) ** (i / Math.max(1, n - 1)) * k; o.frequency.setValueAtTime(x * 1.9, at); o.frequency.exponentialRampToValueAtTime(x, at + gap * .55); o.frequency.setValueAtTime(x, at + gap * .98); } o.connect(h).connect(v); o.start(t); o.stop(end + .005); }
}
function pluck(c, out, t, { f, d = .1, g = .04, echo = 0, gap = .066 }) { // weicher, reiner ton mit angetipptem anfang und kurzem echo
  for (let i = 0; i <= echo; i++) { const at = t + i * gap * 2, k = g * .34 ** i, o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(f * 1.7, at); o.frequency.exponentialRampToValueAtTime(f, at + .008);
    v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(k, at + .002); v.gain.exponentialRampToValueAtTime(k / 1000, at + d * 1.6); v.gain.linearRampToValueAtTime(0, at + d * 1.6 + .005); o.connect(v).connect(out); o.start(at); o.stop(at + d * 1.6 + .01); }
}
function buzz(c, out, t, { f, d = .04, g = .025 }) { // gestörtes stück: ein ton, den ein zweiter schnell verbiegt, hart abgeschnitten
  const o = c.createOscillator(), m = c.createOscillator(), k = c.createGain(), v = c.createGain(); o.frequency.value = f; m.frequency.value = f * .37; k.gain.value = f * .5; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .0015); v.gain.setValueAtTime(g, t + d - .003); v.gain.linearRampToValueAtTime(0, t + d);
  m.connect(k).connect(o.frequency); o.connect(v).connect(out); for (const x of [o, m]) { x.start(t); x.stop(t + d + .005); }
}
const glitch = (c, o, t, { list, gap = .034, d = .026, g = .03, cut = 2600 }) => list.forEach((f, i) => f && syn(c, o, t + i * gap, { f, d, g, cut: [cut, cut * .5], q: 2, det: 4, a: .001, type: 'square' })); // kurze stotternde stufen, 0 ist eine lücke
const rooms = new WeakMap(); // dunkler, kurzer raum hinter den tönen
function wire(c, level) {
  let R = rooms.get(c); if (!R) { const N = Math.round(c.sampleRate * .55), b = c.createBuffer(2, N, c.sampleRate); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let y = 0; for (let i = 0; i < N; i++) { const p = i / N; y += (Math.random() * 2 - 1 - y) * (.34 * (1 - p) + .05); x[i] = y * (1 - p) ** 3; } } R = c.createConvolver(); R.buffer = b; const w = c.createGain(); w.gain.value = .32; R.connect(w).connect(c.destination); rooms.set(c, R); }
  const v = c.createGain(); v.gain.value = level; v.connect(c.destination); v.connect(R); return v;
}
const hiss = new WeakMap();
function grain(c, out, t, { f, q = 1.4, d = .02, g = .03 }) { // körniger stoß: ein kurzes stück rauschen in einem engen band, hart abgeschnitten
  let N = hiss.get(c); if (!N) { N = c.createBuffer(1, c.sampleRate >> 1, c.sampleRate); const x = N.getChannelData(0); let y = 0; for (let i = 0; i < x.length; i++) { if (i % 5 === 0) y = Math.random() * 2 - 1; x[i] = y; } hiss.set(c, N); }
  const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = N; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .001); v.gain.setValueAtTime(g * .8, t + d - .002); v.gain.linearRampToValueAtTime(0, t + d); s.connect(b).connect(v).connect(out); s.start(t, Math.random() * .4, d + .01);
}
// [rang, mindestabstand in ms, ton]. x: tiefe im baum, nummer der platte oder dauer in ms
const TONES = {
  hover: [1, 45, (c, o, t) => beep(c, o, t, { f: 2350, to: 2100, d: .022, g: .032, a: .001 })],
  shut: [2, 90, (c, o, t) => pluck(c, o, t, { f: 415, d: .09, g: .04, echo: 1 })],
  type: [3, 0, (c, o, t, x = [0, 700]) => { const a = t + x[0] / 1000, len = (x[1] - x[0]) / 1000, n = Math.max(4, Math.min(8, Math.round(len / .056))); readout(c, o, a, { f: 2090, n, g: .02 }); for (let at = n * .028 + .04, i = 0; at < len; at += .062, i++) if (i % 5 !== 3) hold(c, o, a + at, { f: [5480, 7320], d: .028, g: .013 }); }], // x: von, bis in ms. erst ein auslesen, dann getippte zeichen im festen raster
  tap: [3, 40, (c, o, t) => { pluck(c, o, t, { f: 392, d: .07, g: .032 }); pluck(c, o, t, { f: 653, d: .05, g: .022 }); }],
  note: [4, 200, (c, o, t) => { hold(c, o, t, { f: [1318, 3954], d: .035, g: .02 }); hold(c, o, t + .07, { f: [1318, 3954], d: .035, g: .02 }); }],
  back: [5, 110, (c, o, t, x) => { const f = tune(523, x); pluck(c, o, t, { f: f * 1.5, d: .08, g: .032 }); pluck(c, o, t + .06, { f, d: .13, g: .045, echo: 2 }); }],
  open: [6, 110, (c, o, t, x) => { const f = tune(523, x); pluck(c, o, t, { f, d: .08, g: .045 }); pluck(c, o, t + .06, { f: f * 1.5, d: .13, g: .038, echo: 2 }); }],
  file: [6, 90, (c, o, t) => { hold(c, o, t, { f: [2637, 5274, 7911], d: .034, g: .024 }); hold(c, o, t + .05, { f: [1760, 3520], d: .05, g: .016 }); }],
  tab: [7, 110, (c, o, t) => { [[0, .022], [.032, .034], [.076, .05]].forEach(([at, d], i) => buzz(c, o, t + at, { f: [988, 932, 1047][i], d, g: .022 })); pluck(c, o, t + .14, { f: 440, d: .12, g: .034 }); }],
  ask: [7, 150, (c, o, t) => { pluck(c, o, t, { f: 440, d: .1, g: .036 }); pluck(c, o, t + .064, { f: 659, d: .14, g: .032, echo: 2 }); readout(c, o, t + .03, { f: 2090, n: 4, g: .01 }); }],
  plate: [7, 60, (c, o, t, x = 0) => { const f = 2349 * 2 ** (-(x || 0) * 2 / 12); hold(c, o, t, { f: [f, f * 2, f * 3], d: .032, g: .022 }); }],
  zoom: [8, 70, (c, o, t, x = 1) => { const tick = (at, g) => hold(c, o, t + at, { f: [3950, 7900, 11800], d: .007, g }); if (!x) return tick(0, .011); // x: 1 beim ersten dreh, 0 bei jeder weiteren raste
    grain(c, o, t, { f: 2900, d: .022, g: .05 }); grain(c, o, t + .034, { f: 5300, d: .014, g: .036 }); tick(.062, .022); tick(.108, .013); tick(.154, .007); }],
  scan: [7, 150, (c, o, t, x = 850) => syn(c, o, t, { f: 55, to: 73, d: x / 1000 * 1.1, g: .042, cut: [130, 520], q: 4, det: 12, a: x / 2500 })], // leises wummern, solange die abtastzeile läuft
  grow: [9, 200, (c, o, t) => { beep(c, o, t, { f: 160, to: 1900, d: .16, g: .03, a: .05 }); pluck(c, o, t + .13, { f: 659, d: .16, g: .034, echo: 2 }); }],
  sink: [9, 200, (c, o, t) => { beep(c, o, t, { f: 1500, to: 150, d: .14, g: .024 }); pluck(c, o, t + .1, { f: 392, d: .16, g: .036, echo: 1 }); }],
  stack: [10, 250, (c, o, t) => { syn(c, o, t, { f: 55, d: .7, g: .08, cut: [150, 1300], q: 6, det: 13, a: .05 }); [220, 261.6, 329.6].forEach((f, i) => metal(c, o, t + .2 + i * .07, { f: f * 2, r: 2, ix: 1.3, d: .2, g: .026 })); }],
  land: [11, 300, (c, o, t) => { syn(c, o, t, { f: 110, to: 55, d: .5, g: .032, cut: [700, 120], q: 5, det: 13, a: .06 }); beep(c, o, t, { f: 1300, to: 260, d: .1, g: .022 }); pluck(c, o, t + .3, { f: 523, d: .1, g: .03 }); pluck(c, o, t + .36, { f: 784, d: .16, g: .026, echo: 2 }); }], // eine platte des stapels kommt nach vorn
  dive: [11, 400, (c, o, t) => { for (const at of [0, .036, .072]) hold(c, o, t + at, { f: [1760, 3520], d: .014, g: .014 }); beep(c, o, t + .11, { f: 2600, to: 140, d: .16, g: .024 }); syn(c, o, t, { f: 165, to: 41, d: .72, g: .05, cut: [1100, 120], q: 6, det: 14, a: .08 }); beep(c, o, t + .2, { f: 82, to: 44, d: .5, g: .06, a: .04 }); pluck(c, o, t + .24, { f: 330, d: .2, g: .03, echo: 2 }); }],
  rise: [11, 400, (c, o, t) => { beep(c, o, t, { f: 46, to: 82, d: .4, g: .06, a: .03 }); syn(c, o, t, { f: 41, to: 165, d: .62, g: .055, cut: [130, 2600], q: 9, det: 16, a: .06 }); glitch(c, o, t + .28, { list: [220, 262, 0, 330, 440, 0, 523, 659], gap: .036, g: .02 }); metal(c, o, t + .6, { f: 622, r: 2, ix: 1, d: .25, g: .026 }); }],
  done: [12, 200, (c, o, t) => { pluck(c, o, t, { f: 659, d: .1, g: .042 }); pluck(c, o, t + .08, { f: 988, d: .2, g: .042, echo: 2 }); }],
  fail: [13, 200, (c, o, t) => { buzz(c, o, t, { f: 466, d: .07, g: .036 }); buzz(c, o, t + .11, { f: 349, d: .11, g: .036 }); }],
};
const LEVEL = { AUS: 0, LEISE: .4, NORMAL: 1 };
const sfx = { ctx: null, want: null, at: {}, scan: null, type: null, turn: 0, rest: 0, count: 0, last: '' };
const playing = () => typeof spek !== 'undefined' && !!spek.m && !spek.m.paused && !spek.m.muted && spek.m.volume > 0;
function chime(name, x) { // meldet einen anlass an. gespielt wird, sobald alles gelaufen ist, was dazugehört
  if (!LEVEL[prefs.sfx] || document.hidden) return; const w = sfx.want; if (w) { if (TONES[name][0] > TONES[w.name][0]) Object.assign(w, { name, x }); return; }
  sfx.want = { name, x }; setTimeout(() => { const { name, x } = sfx.want; sfx.want = null; sound(name, x); }, 0);
}
function sound(name, x) {
  const [rank, gap, make] = TONES[name], t = performance.now(), song = playing(); if (t - (sfx.at[name] ?? -1e9) < gap || (song && rank < 3)) return; sfx.at[name] = t; // neben musik kein ticken
  try {
    const c = sfx.ctx ||= new AudioContext({ latencyHint: 'interactive' }), go = () => {
      const v = wire(c, LEVEL[prefs.sfx] * (song ? .45 : 1)); make(c, v, c.currentTime + .004, x); if (name === 'scan' || name === 'type') sfx[name] = v; sfx.count++; sfx.last = name; setTimeout(() => v.disconnect(), 3000);
    };
    if (c.state === 'running') go(); else c.resume().then(() => { if (performance.now() - t < 300) go(); }, () => {}); // kommt der ton zu spät, bleibt er weg
    clearTimeout(sfx.rest); sfx.rest = setTimeout(() => c.suspend().catch(() => {}), 20000); // ohne töne gibt das programm die tonausgabe frei
  } catch {} // ohne tonausgabe bleibt alles still
}
function notch() { if (!LEVEL[prefs.sfx] || document.hidden) return; const t = performance.now(), first = t - sfx.turn > 350; sfx.turn = t; sound('zoom', +first); } // eine raste am rad
function cut(k) { const v = sfx[k]; if (!v) return; sfx[k] = null; v.gain.setTargetAtTime(0, sfx.ctx.currentTime, .015); }
// solange sich die schilder hinschreiben, läuft das auslesen mit: 230 ms nach seinem ast beginnt ein schild, 260 ms später steht es
function typing(nodes) {
  if (calm || !LEVEL[prefs.sfx] || document.hidden) return; const t = performance.now(), l = nodes.map(n => n.start + 230 - t).filter(x => x > 0); cut('type'); if (l.length) sound('type', [Math.min(...l), Math.min(1400, Math.max(...l) + 230)]);
}
// knöpfe und zeilen: überfahren tickt, klicken klickt
{ const SPOT = 'button, .zeile'; let was = null;
  addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest?.(SPOT) || null; if (b && b !== was) chime('hover'); was = b; }, true);
  addEventListener('click', e => { if (e.target.closest?.('button')) chime('tap'); }, true); }
