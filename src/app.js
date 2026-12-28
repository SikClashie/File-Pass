'use strict';
if (location.hash === '#nacht') document.documentElement.classList.add('nacht'); // schon vor den einstellungen, sonst blitzt es beim start hell
// ---------- helfer ----------
const $ = s => document.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// pfade: windows trennt mit \ und kennt keinen unterschied zwischen groß und klein, linux trennt mit / und unterscheidet. DIV ist der trenner
const WIN = api.win, DIV = WIN ? '\\' : '/';
const caseKey = s => (WIN ? s.toLowerCase() : s), trimSep = s => (WIN ? s.replace(/\\+$/, '') : s.length > 1 ? s.replace(/\/+$/, '') : s);
const inDir = d => { d = trimSep(d); return d.endsWith(DIV) ? d : d + DIV; }; // so beginnt alles, was in diesem ordner liegt
const CY = '#4ce7f3', ON = '#38322f', FONT = 'Bahnschrift, "Segoe UI", "Yu Gothic UI", "Noto Sans", "Noto Sans CJK JP", Ubuntu, Cantarell, sans-serif';
// farben der zeichenfläche. ON steht immer auf türkis, PAPER auf INK
const HELL = { INK: '#38322f', PAPER: '#fff', LINE: '#c2bfbd', MAIN: '#77716d', RAY: '#dcdad9', HALO: 'rgba(255,255,255,.9)', FACE: '#fff', RIM: '#d9d7d6', BLANK: '#e4e2e4', BACK: '#f1f0f2', HAZE: '#fff', GHOST: '84,84,130', DEEP: 1, TAG: '#38322f' };
const DUNKEL = { INK: '#e8f4f4', PAPER: '#04161d', LINE: '#48767d', MAIN: '#b4d0d3', RAY: '#183f48', HALO: 'rgba(2,16,21,.9)', FACE: '#04171d', RIM: '#17424b', BLANK: '#08232b', BACK: '#021116', HAZE: '#04161c', GHOST: '80,190,200', DEEP: 1.2, TAG: '#2fd3bd' };
let { INK, PAPER, LINE, MAIN, RAY, HALO, FACE, RIM, BLANK, BACK, HAZE, GHOST, DEEP, TAG } = HELL;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.16,1,.3,1)';
const anim = (e, f, o) => e.animate(f, { easing: OUT, fill: 'backwards', ...o, duration: calm ? 1 : o.duration, delay: calm ? 0 : o.delay || 0 });
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
const num = (n, d = 1) => n.toLocaleString(LOC, { maximumFractionDigits: d });
function size(b) { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1000 && i < 4) { b /= 1024; i++; } return num(b, b < 10 && i ? 1 : 0) + ' ' + u[i]; }
const when = t => t ? new Date(t).toLocaleString(LOC, { hourCycle: 'h23', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–';
// unter android liefert die app vorschaubilder und medien über eine https-adresse statt über dm://
const dm = (h, it, s) => `${api.dm || 'dm://'}${h}/?p=${encodeURIComponent(it.path)}&v=${Math.round(it.mtime || 0)}${s ? '&s=' + s : ''}`;
let collate = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const rnd = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
// berührung: finger und stift statt maus. touchAt merkt sich die letzte berührung, damit nachgeschobene maus-ereignisse (dblclick, contextmenu) nicht doppelt wirken
const touchy = e => e.pointerType === 'touch' || e.pointerType === 'pen', coarse = matchMedia('(pointer: coarse)'); // coarse: das gerät wird vor allem mit dem finger bedient
const touching = new Set(); let touchAt = 0; const touched = () => performance.now() - touchAt < (touching.size ? 4000 : 700); // geht ein pointerup verloren, verfällt der finger nach 4 s
addEventListener('pointerdown', e => { if (touchy(e)) { touching.add(e.pointerId); touchAt = performance.now(); } }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (touchy(e)) { touching.delete(e.pointerId); touchAt = performance.now(); } }, true);
// geräte ohne zeiger: chromium hält :hover nach dem tippen fest, bis woanders getippt wird (das + blieb leuchtend). dort fallen die hover-regeln weg
const topParts = t => { const o = []; let d = 0, a = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { o.push(t.slice(a, i).trim()); a = i + 1; } } o.push(t.slice(a).trim()); return o; };
const noHover = rules => { for (let i = rules.length - 1; i >= 0; i--) { const r = rules[i]; if (!r.selectorText) { if (r.cssRules) noHover(r.cssRules); continue; } if (!r.selectorText.includes(':hover')) continue;
  const keep = topParts(r.selectorText).map(x => x.replace(/:is\(([^()]*)\)/g, (m, inner) => { const q = topParts(inner).filter(y => y !== ':hover'); return q.length ? `:is(${q.join(', ')})` : ':hover'; })).filter(x => !x.includes(':hover'));
  if (keep.length) r.selectorText = keep.join(', '); else (r.parentRule || r.parentStyleSheet).deleteRule(i); } };
if (matchMedia('(hover: none)').matches) for (const sh of document.styleSheets) try { noHover(sh.cssRules); } catch {}
const bar = () => coarse.matches ? 46 : 34; // höhe der unteren leiste
// finger sichtbar machen: vom tippen geht ein kreis aus, langes drücken füllt einen ring, zwei finger spannen ein band mit ihren zugrichtungen
(() => {
  const layer = el('div', 'spur'), pts = new Map(); let holdEl = null, holdT = 0, band = null; document.body.append(layer);
  const at = (e, x, y, s = '') => { e.style.transform = `translate(${x}px,${y}px)${s}`; }, put = (e, x, y) => { e.style.left = x + 'px'; e.style.top = y + 'px'; }; // put: feste stelle, sonst würde scale die verschiebung mitskalieren
  const stopHold = () => { clearTimeout(holdT); holdEl?.remove(); holdEl = null; };
  const line = () => { const e = el('i', 'strich'); layer.append(e); return e; }, dot = () => { const e = el('i', 'punkt'); layer.append(e); return e; };
  const span = (e, a, b) => { e.style.width = Math.hypot(b[0] - a[0], b[1] - a[1]) + 'px'; at(e, a[0], a[1], ` rotate(${Math.atan2(b[1] - a[1], b[0] - a[0])}rad)`); }; // breite statt scaleX, damit die striche gleich lang bleiben
  const draw = () => {
    if (pts.size < 2) { band?.all.forEach(e => e.remove()); band = null; return; }
    const [p, q] = [...pts.values()];
    if (!band) { band = { from: [[p.x, p.y], [q.x, q.y]], mid: line(), v: [line(), line()], d: [dot(), dot()], c: el('i', 'mitte') }; band.v.forEach(e => e.classList.add('zug')); layer.append(band.c); band.all = [band.mid, ...band.v, ...band.d, band.c]; }
    span(band.mid, [p.x, p.y], [q.x, q.y]); [p, q].forEach((o, i) => { span(band.v[i], band.from[i], [o.x, o.y]); at(band.d[i], o.x, o.y); }); at(band.c, (p.x + q.x) / 2, (p.y + q.y) / 2);
  };
  addEventListener('pointerdown', e => {
    if (!touchy(e)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY }); stopHold();
    if (pts.size > 1) return draw();
    if (!calm) { const w = el('i', 'welle'); layer.append(w); put(w, e.clientX, e.clientY); pts.get(e.pointerId).w = w;
      if (e.target === cv) { const r = cv.getBoundingClientRect(), [wx, wy] = toWorld(e.clientX - r.left, e.clientY - r.top), stay = () => { if (!w.isConnected) return; put(w, (wx - cam.x) * cam.z + vw() / 2 + r.left, (wy - cam.y) * cam.z + vh() / 2 + r.top); requestAnimationFrame(stay); }; requestAnimationFrame(stay); } // im geflecht bleibt der kreis an seiner stelle, auch wenn die ansicht weiterzieht
      w.animate([{ scale: .15, opacity: 1 }, { scale: .7, opacity: .8, offset: .45 }, { scale: 1, opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => w.remove()); }
    holdT = setTimeout(() => { if (pts.size !== 1) return; holdEl = el('i', 'halt'); holdEl.innerHTML = '<svg viewBox="-40 -40 80 80"><circle r="34" pathLength="100"/></svg>'; layer.append(holdEl); put(holdEl, e.clientX, e.clientY); holdEl.querySelector('circle').animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 330, fill: 'forwards' }).finished.then(() => holdEl?.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.3 }], { duration: 260, fill: 'forwards' })); }, 150); // langes drücken: 150 ms warten, bis 480 ms füllt sich der ring
  }, true);
  addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; o.x = e.clientX; o.y = e.clientY; if (Math.hypot(o.x - o.x0, o.y - o.y0) > 10) { stopHold(); if (!o.swipe) { o.swipe = true; o.w?.animate([{}, { opacity: 0 }], { duration: 120, fill: 'forwards' }); } } // aus dem tippen wird ein wischen: der kreis weicht der spur
    if (o.swipe && pts.size === 1 && !calm && Math.hypot(o.x - o.lx, o.y - o.ly) > 3) { const t = el('i', 'schweif'), d = Math.hypot(o.x - o.lx, o.y - o.ly), ux = (o.x - o.lx) / d * 2, uy = (o.y - o.ly) / d * 2; layer.append(t); span(t, [o.lx - ux, o.ly - uy], [o.x + ux, o.y + uy]); /* je 2 px länger, damit die stücke ohne lücke ineinander laufen */ o.lx = o.x; o.ly = o.y; t.animate([{ opacity: .6, transform: t.style.transform }, { opacity: 0, transform: t.style.transform + ' scaleY(.25)' }], { duration: 520, easing: 'ease-out', fill: 'forwards' }).finished.then(() => t.remove(), () => t.remove()); } // ein finger zieht eine verblassende spur
    if (pts.size > 1) draw(); }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!pts.delete(e.pointerId)) return; stopHold(); draw(); }, true);
})();
// finger: langes drücken auf einen gemerkten ordner oder eine tab-karte zeigt das × zum entfernen. das tippen, mit dem der finger loslässt, öffnet nichts
let xT = 0, xEat = null;
addEventListener('pointerdown', e => { const b = e.target.closest?.('.short, .card'); for (const o of document.querySelectorAll('.zeigt')) if (o !== b) o.classList.remove('zeigt'); clearTimeout(xT); if (!touchy(e) || !b || b.classList.contains('zeigt')) return; xT = setTimeout(() => { b.classList.add('zeigt'); xEat = b; navigator.vibrate?.(12); }, 480); }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => clearTimeout(xT), true);
addEventListener('click', e => { if (xEat && e.target.closest?.('.short, .card') === xEat) { e.stopPropagation(); e.preventDefault(); } xEat = null; }, true);
const short = (s, n) => s.length <= n ? s : s.slice(0, Math.ceil(n * .62)) + '…' + s.slice(-Math.floor(n * .3));

const EXT = {
  BILDER: 'jpg jpeg png gif webp bmp avif tif tiff heic heif arw cr2 cr3 nef dng raf orf rw2 psd', VIDEOS: 'mp4 mov mkv webm m4v avi mts m2ts wmv mpg mpeg mxf',
  MUSIK: 'mp3 flac wav m4a ogg opus aac wma aiff', PROGRAMME: 'exe msi lnk appx msix url',
  DOKUMENTE: 'pdf doc docx odt rtf txt md xls xlsx ods csv ppt pptx odp epub json xml html css js ts py java c cpp h cs ps1 bat sh ini log yml yaml toml srt tex kt gradle qml',
};
const KIND = {}; for (const k in EXT) for (const e of EXT[k].split(' ')) KIND[e] = k;
const ext = it => /\.([^.]+)$/.exec(it.name)?.[1].toLowerCase() || '';
const kind = it => it.dir ? 'ORDNER' : KIND[ext(it)] || 'ANDERES';
const TEXT = /^(txt|md|csv|json|xml|html|css|js|ts|py|java|c|cpp|h|cs|ps1|bat|sh|ini|log|yml|yaml|toml|srt|tex|kt|gradle|qml)$/;
const PLAYS = /^(mp4|m4v|webm|mov|mkv|mp3|wav|flac|ogg|opus|m4a|aac)$/;
const WEBPIC = /^(jpe?g|png|gif|webp|bmp|avif)$/;

// ---------- zustand ----------
let home, path = [];             // offener ast, von HOME bis zum aktuellen knoten
const dying = new Set();         // äste, die gerade einfahren
let sel = null, hover = null;    // angesehene datei, knoten unter dem zeiger
const marked = new Map();        // mit strg gesammelt
let buffer = null, busy = false, sort = 'NAME', query = '', token = 0;
const pretend = new Set();       // nur zum schein gelöscht
let now = performance.now();
let tabs = [], tab = null;       // jeder tab hat sein eigenes geflecht
const cur = () => path[path.length - 1];
const dirNode = () => path.findLast(n => n.type === 'dir' || n.type === 'drive');
let prefs = { hidden: false, theme: 'HELL', lang: 'WIE WINDOWS', tone: 'RAHMEN', dbl: 'ABSPIELEN', sfx: 'AUS', tint: false, glitch: false }, via = null; // via: ziel eines sprungs, der auch durch versteckte ordner führen darf
const passing = i => (via && i.dir && within(via, i.path)) || path.some(n => n.item?.path === i.path);
const itemsOf = d => (d?.items || []).filter(i => !pretend.has(i.path) && (!i.hidden || prefs.hidden || passing(i)));

// ---------- knoten ----------
const cv = $('#net'); let g = cv.getContext('2d'); // g zeigt kurz auf ein anderes blatt, wenn das geflecht für den ebenenwechsel abgelichtet wird
const fontOf = n => n.type === 'home' ? `700 24px ${FONT}` : n.type === 'file' ? `500 13px ${FONT}` : `600 14px ${FONT}`;
function node(type, key, label, parent, more) {
  const n = { type, key, label, parent, kids: [], ox: 0, oy: 0, tx: 0, ty: 0, x: 0, y: 0, grow: 0, start: 0, open: 0, lit: 0, dim: 0, ...more };
  return dress(n);
}
// eigene bezeichnungen folgen der sprache, namen von der platte nie
const say = n => n.type === 'home' && n.net ? T(n.label) : n.type === 'group' && /^(g:|zuletzt)/.test(n.key) ? T(n.label) : n.key.startsWith('ort') ? T(n.label.toUpperCase()) : n.label;
const fullName = n => n.type === 'file' ? n.label : say(n).toUpperCase();
function dress(n) {
  const { type } = n; n.text = short(fullName(n), type === 'file' ? 26 : type === 'group' ? 40 : 24);
  n.tail = type === 'group' ? '  /  ' + n.items.length : type === 'host' ? '  /  ' + (n.ms == null ? T('OFFLINE') : n.shares.length) : ''; n.text += n.tail;
  g.font = fontOf(n); n.tw = g.measureText(n.text).width; if (n.sub) { g.font = `500 11px ${FONT}`; n.sw = g.measureText(n.sub).width; }
  n.pic = type === 'file' && kind(n.item) === 'BILDER';
  return n;
}
// platzbedarf rund um den punkt, je nach art und seite
function boxOf(n, flip = n.flip) {
  if (n.type === 'drive') return [-46, -46, 46, 62];
  if (n.pic) return [-56, -42, 56, 60];
  const w = n.tw + (n.type === 'file' ? 18 : 40);
  if (n.type === 'group') { const W = Math.max(w, n.sub ? n.sw + 34 : 0), low = n.sub ? 31 : 16; return flip ? [-66 - W, -72, 10, low] : [-10, -72, 66 + W, low]; }
  return flip ? [-w - 10, -14, 10, 14] : [-10, -14, w + 10, 14];
}
const hits = (a, b, m) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
const shift = (b, x, y) => [b[0] + x, b[1] + y, b[2] + x, b[3] + y];
function crosses(x, y, b) { // schneidet der ast vom ursprung nach x,y das rechteck?
  let t0 = 0, t1 = .97;
  for (const [d, lo, hi] of [[x, b[0], b[2]], [y, b[1], b[3]]]) {
    if (Math.abs(d) < 1e-6) { if (lo > 0 || hi < 0) return false; continue; }
    const a = lo / d, c = hi / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 < t1;
}

// große mengen verzweigen sich weiter, statt zu einem knäuel zu werden
const leaf = i => i.type ? i : { type: i.dir ? 'dir' : 'file', key: i.path, label: i.name, item: i };
function sorted(items) {
  const cmp = { NAME: (a, b) => collate.compare(a.name, b.name), DATUM: (a, b) => b.mtime - a.mtime, 'GRÖSSE': (a, b) => b.size - a.size || collate.compare(a.name, b.name) }[sort];
  return [...items].sort((a, b) => (b.dir - a.dir) || cmp(a, b));
}
// als liste trägt der knoten nur den einen zweig, der gerade gebraucht wird
function shape(p, items) {
  if (!isList(p)) { p.rows = null; return branch(p, items); }
  p.rows = sorted(items); p.lw = needW(p); return p.rows.filter(i => i.path === p.keep).map(leaf);
}
function branch(parent, items) {
  items = sorted(items);
  if (items.length <= 26) return items.map(leaf);
  // ordner sucht man beim namen: sie hängen offen am ast, solange der platz reicht. nur dateien kommen in mappen.
  const dirs = items.filter(i => i.dir), files = items.filter(i => !i.dir), open = clamp(Math.round(vw() * vh() / 28000), 32, 60);
  const out = dirs.length <= open ? dirs.map(leaf) : ranges(parent, dirs, 'o'); if (!files.length) return out;
  const by = {}; for (const i of files) (by[kind(i)] ??= []).push(i);
  if (!dirs.length && Object.keys(by).length === 1) return ranges(parent, files, 'd');
  return [...out, ...Object.entries(by).flatMap(([k, l]) => l.length <= 5 ? l.map(leaf) : [{ type: 'group', key: 'g:' + k, label: k, sub: inside(l), items: l }])];
}
// mappen sagen, was in ihnen steckt: bei musik je interpret eine, sonst nach anfangsbuchstaben. darunter stehen ein paar namen aus dem inhalt
const parts = i => { const p = (i.dir ? i.name : i.name.replace(/\.[^.\s]{1,5}$/, '')).split(/\s+[-–—]\s+/).map(s => s.trim()).filter(Boolean); while (p.length > 1 && /^\d{1,3}\.?$/.test(p[0])) p.shift(); p[0] = (p[0] || i.name).replace(/^(\d{1,3}\.\s*|0\d\s+)(?=\S)/, ''); return p; }; // titelnummern vorn zählen nicht
const many = (list, f) => { const m = new Map(); for (const i of list) { const s = f(i); if (!s) continue; const k = s.toLowerCase(), e = m.get(k) || { name: s, items: [] }; e.items.push(i); m.set(k, e); } return [...m.values()].sort((a, b) => b.items.length - a.items.length); };
function inside(list) { // drei namen aus dem inhalt, häufige zuerst
  const m = many(list, i => parts(i)[0]), top = m[0]?.items.length > 1 ? m.slice(0, 3) : [m[0], m[m.length >> 1], m[m.length - 1]].filter((x, i, a) => x && a.indexOf(x) === i);
  return top.map(x => short(x.name.replace(/_+/g, ' '), 18)).join(' · ') + (m.length > top.length ? ' …' : '');
}
function letters(parent, items, name) {
  const cls = i => { const c = name(i).normalize('NFD')[0]?.toUpperCase() || '#'; return /\d/.test(c) ? '0' : /\p{L}/u.test(c) ? c : '#'; }, runs = new Map(); for (const i of items) { const c = cls(i); runs.has(c) ? runs.get(c).push(i) : runs.set(c, [i]); }
  if (runs.size < 3) return null; const full = Math.max(26, items.length / 18), out = [];
  for (const [c, l] of [...runs].sort((a, b) => (a[0] !== '#') - (b[0] !== '#') || collate.compare(a[0], b[0]))) { const o = out[out.length - 1]; if (o && o.l.length + l.length <= full) { o.b = c; o.l.push(...l); } else out.push({ a: c, b: c, l: [...l] }); }
  if (out.length < 2) return null; const face = (o, end) => o === '0' ? (end ? '9' : '0') : o;
  return out.map(o => ({ type: 'group', key: `${parent.key}/l:${o.a}${o.b}`, label: o.a === o.b && o.a !== '0' ? o.a : `${face(o.a)} – ${face(o.b, true)}`, sub: inside(o.l), items: o.l }));
}
function ranges(parent, items, tag) {
  let full = i => i.name;
  if (sort === 'NAME') {
    let d = 0; while (d < 4 && items.every(i => parts(i).length > d + 1 && parts(i)[d].toLowerCase() === parts(items[0])[d].toLowerCase())) d++; // was alle gemeinsam haben, unterscheidet nichts
    const name = i => parts(i).slice(d).join(' '), acts = tag === 'd' && kind(items[0]) === 'MUSIK' ? many(items, i => parts(i).length > d + 1 ? parts(i)[d] : null).filter(m => m.items.length >= 5 && m.items.length < items.length).slice(0, 12) : [];
    if (acts.length) {
      const own = new Set(acts.flatMap(a => a.items)), rest = items.filter(i => !own.has(i)), out = acts.sort((a, b) => collate.compare(a.name, b.name)).map(a => ({ type: 'group', key: `${parent.key}/k:${a.name.toLowerCase()}`, label: a.name, items: a.items }));
      return [...out, ...(rest.length <= 12 ? rest.map(leaf) : letters(parent, rest, name) || [{ type: 'group', key: parent.key + '/k:', label: T('WEITERE'), sub: inside(rest), items: rest }])];
    }
    const l = letters(parent, items, name); if (l) return l; if (d) full = name; // innerhalb eines interpreten steht sein name nicht noch einmal da
  }
  const n = Math.min(20, Math.ceil(items.length / 24)), at = i => Math.floor(i * items.length / n);
  // so viel vom namen, dass er sich vom nachbarn jenseits der grenze unterscheidet, dann bis zum wortende
  const mark = (name, other) => { const s = name.replace(/\.[^.]{1,5}$/, ''); let c = 0; while (other && c < s.length && s[c].toLowerCase() === other[c]?.toLowerCase()) c++; const e = s.slice(Math.max(c + 1, 3)).search(/[\s_.,()]|$/); return s.length <= 16 ? s : s.slice(0, clamp(Math.max(c + 1, 3) + e, 3, 16)).trim(); };
  return Array.from({ length: n }, (_, i) => {
    const l = items.slice(at(i), at(i + 1)), a = l[0], b = l[l.length - 1];
    return { type: 'group', key: `${parent.key}/${tag}${i}`, label: sort === 'NAME' ? `${mark(full(a), i ? full(items[at(i) - 1]) : '')} – ${mark(full(b), i < n - 1 ? full(items[at(i + 1)]) : '')}` : sort === 'DATUM' ? `${new Date(a.mtime).toLocaleDateString(LOC)} – ${new Date(b.mtime).toLocaleDateString(LOC)}` : a.dir ? `${mark(a.name)} – ${mark(b.name)}` : T('BIS {0}', size(a.size)), items: l };
  });
}
function setKids(p, specs, again) {
  const old = new Map(p.kids.map(k => [k.key, k])); let i = 0;
  p.kids = specs.map(s => {
    const o = old.get(s.key);
    if (o) { old.delete(s.key); const f = node(s.type, s.key, s.label, p, s); Object.assign(o, { label: f.label, text: f.text, tw: f.tw }); if (s.item) o.item = s.item; if (s.type === 'group') { o.items = s.items; o.sub = f.sub; o.sw = f.sw; } return o; }
    const n = node(s.type, s.key, s.label, p, s); n.start = performance.now() + (again ? 60 : 170) + i++ * Math.min(26, 520 / specs.length); return n;
  });
  for (const o of old.values()) kill(o);
  spread(p);
}
function kill(n) { n.dead = true; n.kids.forEach(kill); n.end = performance.now(); n.from = n.grow; dying.add(n); if (sel === n) look(null); if (hover === n) hover = null; if (listed === n) showNames(null); }

// kinder fächern sich vom stamm weg auf, jedes sucht den nächsten freien platz
function spread(p) {
  const n = p.kids.length, root = p.type === 'home'; if (!n) { p.boxes = null; return; }
  // neben einer liste wächst der zweig einer datei zur anderen seite, weg vom ankommenden ast
  const th = root ? -Math.PI / 2 : p.rows && p.kids[0].type === 'file' ? (p.ty > 0 ? 1 : -1) * (leftward(p) ? 1.29 : 1.85) : Math.atan2(p.ty, p.tx), fan = root ? Math.PI * 2 : clamp(1.1 + n * .26, 1.3, 4.5);
  const label = p.tw * (root ? 1 : 1.35) + 60, own = [-46, -40, label, 40], put = [own];
  const ends = [], r0 = root ? 190 : 130, wide = n > 26 ? clamp(vw() / vh() * .85, 1.35, 2) : 1.35; // viele äste nutzen die breite des schirms
  p.kids.forEach((k, i) => {
    const base = th - fan / 2 + fan * (i + .5) / n + (rnd(k.key) - .5) * .12;
    // abwägen: kurzer ast, gewünschte richtung, möglichst keine kreuzung
    let best = null, cost = Infinity;
    for (let r = r0 + rnd(k.key + 'r') * 46; r < cost; r += 14) for (let d = 0; d <= 9; d++) for (const da of d ? [d * .085, -d * .085] : [0]) {
      let c = r + Math.abs(da) * 210; if (c >= cost) continue;
      const a = base + da, x = Math.cos(a) * r * wide, y = Math.sin(a) * r, flip = Math.cos(a) < -.15, b = shift(boxOf(k, flip), x, y);
      if (put.some(q => hits(b, q, 9))) continue;
      put.forEach((q, j) => { if (j && crosses(x, y, q)) c += 95; }); ends.forEach(e => { if (crosses(e[0], e[1], b)) c += 95; });
      if (c < cost) { cost = c; best = { x, y, flip, b }; }
    }
    k.tx = best.x; k.ty = best.y; k.flip = best.flip; k.sprigs = null; put.push(best.b); ends.push([best.x, best.y]);
    if (!k.grow) { k.ox = k.tx; k.oy = k.ty; }
  });
  p.boxes = put;
}
// der ast wird so lang, dass die neue verzweigung hinter allem bisherigen beginnt
function stretch() {
  let bx = 0, by = 0; home.ax = home.ay = 0; const seen = [...(home.boxes || [])];
  for (let i = 1; i < path.length; i++) {
    const n = path[i], d = Math.hypot(n.tx, n.ty) || 1, ux = n.tx / d, uy = n.ty / d;
    const proj = (b, sx, sy) => Math.max(b[0] * sx, b[2] * sx) + Math.max(b[1] * sy, b[3] * sy);
    const front = Math.max(...seen.map(b => proj(shift(b, -bx, -by), ux, uy)));
    const back = Math.max(50, ...(n.boxes || []).map(b => proj(b, -ux, -uy)));
    n.long = Math.max(d, front + back + 36);
    bx += ux * n.long; by += uy * n.long; n.ax = bx; n.ay = by;
    for (const b of n.boxes || [[-50, -40, 120, 40]]) seen.push(shift(b, bx, by));
  }
}

// ---------- öffnen und schließen ----------
async function open(n) {
  const t = ++token; showNames(null); closeFind(true); if (sel) look(null);
  const at = path.indexOf(n); if (at < 0 || at < path.length - 1) chime(at < 0 ? 'open' : 'back', at < 0 ? path.indexOf(n.parent) : at);
  if (at < 0) {
    const pi = path.indexOf(n.parent); if (pi < 0) return;
    cutTo(pi); path.push(n);
  } else cutTo(at);
  n.keep = null; n.open = 1; n.boxes = n.boxes && n.kids.length ? n.boxes : null; stretch(); aim(); hud();
  try {
    if (n.type === 'group') setKids(n, shape(n, n.items));
    else if (n.type === 'host') { api.unwatch(); setKids(n, n.shares.map(shareSpec)); if (!n.shares.length) note('Dieser Rechner zeigt keine Freigaben.'); }
    else if (n.type === 'home') { await loadHome(); if (t !== token) return; }
    else {
      n.wait = true; const t0 = performance.now(), l = await api.list(n.item.path); n.wait = false; feed('READ', `${n.label.toUpperCase()}  DIR ${l.filter(i => i.dir).length}  FILE ${l.filter(i => !i.dir).length}  ${ms(performance.now() - t0)}`);
      if (t !== token) return; n.items = l; setKids(n, shape(n, itemsOf(n)), at >= 0); if (at < 0 && l.length >= 30) setTimeout(() => { if (cur() === n) shock(1.3); }, 380); // große ordner reißen das bild kurz auf
    }
  } catch (e) { n.wait = false; if (t !== token) return; chime('fail'); note(e.message); if (n.parent) { cutTo(path.indexOf(n.parent)); stretch(); aim(); hud(); } return; }
  stretch(); aim(); hud(); typing(n.kids);
}
function cutTo(i) { for (const n of path.splice(i + 1)) { n.kids.forEach(kill); n.kids = []; n.boxes = null; n.open = 0; n.long = 0; } }
const back = () => { if (path.length > 1) open(path[path.length - 2]); };
function homeSpecs(d) {
  const specs = (layered() ? d.drives.filter(x => !x.net) : d.drives).map(driveSpec);
  for (const p of d.pins) specs.push({ type: 'dir', key: 'pin' + p.path, label: p.name, item: p });
  for (const p of d.places) specs.push({ type: 'dir', key: 'ort' + p.path, label: p.name, item: p });
  const r = d.recent.filter(i => !pretend.has(i.path)).slice(0, 20); if (r.length) specs.push({ type: 'group', key: 'zuletzt', label: 'ZULETZT', items: r });
  return specs;
}
async function loadHome() {
  if (home.net) return loadNet(home); const h = home, d = await api.home(), specs = []; if (h !== home) return;
  if (layered()) { netz.home = d.drives.filter(x => !x.net); netz.roots = [...new Set([...netz.roots, ...d.drives.filter(x => x.net).map(x => x.path)])]; } // netzlaufwerke wohnen auf der anderen ebene
  specs.push(...homeSpecs(d));
  if (!shorts) { shorts = d.places.filter(p => /^(desktop|dokumente|downloads|bilder|kamera)$/.test(p.name)).map(({ name, path }) => ({ name, path })); showShorts(); }
  if (cur() !== home) return; api.unwatch(); setKids(home, specs, home.kids.length > 0);
}
// etwas hat sich geändert: den offenen ast neu ordnen, ohne ihn zuzuklappen
async function refresh(load = true) {
  const d = dirNode(); if (!d) { if (cur() === home) { try { await loadHome(); } catch {} stretch(); } return; }
  const t = token;
  if (load) { d.wait = !d.items; try { const l = await api.list(d.item.path); if (t !== token || d !== dirNode()) return; d.items = l; } catch (e) { if (t === token) note(e.message); return; } finally { d.wait = false; } }
  const q = query.toLowerCase(); let list = itemsOf(d).filter(i => !q || i.name.toLowerCase().includes(q));
  let i = path.indexOf(d); if (q) cutTo(i);
  for (;;) {
    const p = path[i]; setKids(p, shape(p, list), true);
    const next = path[i + 1]; if (!next) break;
    if (!p.kids.includes(next)) { cutTo(i); break; }
    list = next.items; i++;
  }
  stretch(); aim(); hud();
}

// ---------- kamera ----------
const cam = { x: 0, y: 0, z: .55, tx: 0, ty: 0, tz: .55, vx: 0, vy: 0, vz: 0 };
const vw = () => cv.clientWidth, vh = () => cv.clientHeight;
let room = 0; // seite, auf der die kamera platz für die tafel lässt
// was unten zwischen x0 und x1 belegt ist, gemessen ab der leiste
function floor(x0, x1, y = 1e9) {
  let f = 0; const w = spekW() / 2 + 16, d = $('#deck'); if (spek.on && asScope() && x1 > vw() / 2 - w && x0 < vw() / 2 + w && y > vh() - SPEKH - 36) f = SPEKH - 20;
  if (deck && x1 > vw() - 48 - d.offsetWidth && y > vh() - 66 - d.offsetHeight) f = Math.max(f, d.offsetHeight + 10); return f;
}
function view(side) {
  const n = cur(), b = [-60, -60, 160, 60];
  for (const q of n.boxes || []) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }
  if (isList(n)) { // knoten und liste stehen zusammen in der mitte, neben einer tafel rücken sie nach rechts
    const w = listW(n), l = leftward(n), a = l ? 60 + w : 30, b = l ? 41 + n.tw * 1.36 : beside(n, 1) + w, x = side ? (l ? 14 + a : vw() - 14 - b) : Math.max(a + 14, (vw() + a - b) / 2); return { z: 1, x: (n.ax || 0) + vw() / 2 - x, y: n.ay || 0 };
  }
  const wide = 55 + ($('#panel').offsetWidth || 370) + (asFrame() && $('#panel .player') ? 48 : 0), right = side > 0 ? wide : 46, l = side < 0 ? wide : 46, top = 78, bot = 28 + bar();
  const place = (bot, right) => { const z = clamp(Math.min((vw() - l - right) / (b[2] - b[0]), (vh() - top - bot) / (b[3] - b[1])), .5, 1.25); return { z, x: (n.ax || 0) + (b[0] + b[2]) / 2 + (right - l) / 2 / z, y: (n.ay || 0) + (b[1] + b[3]) / 2 + (bot - top) / 2 / z }; };
  const v = place(bot, right); if (!deck && !(spek.on && asScope())) return v; // läuft etwas, bleiben scope und abspielgerät frei von zweigen
  const clash = v => { let f = 0; for (const q of n.boxes || []) f = Math.max(f, floor((q[0] + (n.ax || 0) - v.x) * v.z + vw() / 2, (q[2] + (n.ax || 0) - v.x) * v.z + vw() / 2, (q[3] + (n.ay || 0) - v.y) * v.z + vh() / 2)); return f; };
  const need = clash(v); if (!need) return v; const up = place(bot + need, right), aside = deck && side <= 0 && place(bot, $('#deck').offsetWidth + 66); return aside && !clash(aside) && aside.z > up.z * .85 ? aside : up; // lieber zur seite als nach oben, wenn der ast dabei nicht schrumpft
}
function turn(v, side) { cam.tx = v.x; cam.ty = v.y; cam.tz = v.z; room = side; }
function aim() { turn(view(0), 0); if (!$('#panel').hidden) settle(); }

// die tafel sucht den nächsten platz am knoten, der keinen anderen knoten verdeckt
let held = null;
function fit(a, v, p = $('#panel')) {
  const main = p.id === 'panel', w = p.offsetWidth, h = p.offsetHeight, W = vw(), H = vh(), c = cur(), bx = c.ax || 0, by = c.ay || 0;
  const sx = (bx + (a === c ? 0 : a.tx) - v.x) * v.z + W / 2, sy = (by + (a === c ? 0 : a.ty) - v.y) * v.z + H / 2;
  const box = (b, x, y) => [(bx + x + b[0] - v.x) * v.z + W / 2, (by + y + b[1] - v.y) * v.z + H / 2, (bx + x + b[2] - v.x) * v.z + W / 2, (by + y + b[3] - v.y) * v.z + H / 2];
  const own = a === c ? box([-40, -40, 60 + c.tw * 1.35, 40], 0, 0) : box(boxOf(a), a.tx, a.ty), rest = c.kids.filter(k => k !== a).map(k => Object.assign(box(boxOf(k), k.tx, k.ty), { group: k.type === 'group' }));
  if (a !== c) rest.push(box([-30, -30, 50 + c.tw * 1.35, 30], 0, 0));
  const L = $('#liste'), sheet = sheetOf && (([x, y]) => [x, y, x + L.offsetWidth, y + L.offsetHeight])(sheetAt(c, (bx - v.x) * v.z + W / 2, (by - v.y) * v.z + H / 2, v.z));
  const film = main && !!p.querySelector('.player'), pad = film && asFrame() ? SPIKE - 4 : 0, dk = main && deck && $('#deck'), dock = dk && [W - 44 - dk.offsetWidth, H - 68 - dk.offsetHeight, W, H], sw = main && asScope() && (film || spek.on) && spekW() / 2, low = sw && [W / 2 - sw, H - SPEKH - 30, W / 2 + sw, H - 40]; // platz für das spektrum
  const off = sx < 0 || sx > W || sy < 40 || sy > H - 40 ? 2000 : 0, maxY = Math.max(60, H - 56 - h); let best = null;
  for (let x = 14; x <= W - w - 14 - pad; x += 18) for (let y = 60 + pad; y <= maxY; y += 18) {
    const e = main ? [sx, sy, sx, sy] : own, dx = Math.max(x - e[2], 0, e[0] - x - w), dy = Math.max(y - e[3], 0, e[1] - y - h);
    let k = off + Math.hypot(dx, dy) + Math.abs(sy - y - 50) * .2; if (main && held?.n === a) k += Math.min(120, Math.hypot(x - sx - held.dx, y - sy - held.dy) * .5);
    if (best && k >= best.cost) continue; const r = [x, y, x + w, y + h];
    if (hits(r, own, main ? 16 + pad * .7 : 5)) k += sheet ? 600 : 3000; for (const q of rest) if (hits(r, q, main ? 8 + pad : 0)) k += main ? 450 : q.group ? 260 : 45; // andere mappen müssen erreichbar bleiben, auch sie haben eine liste
    if (sheet && hits(r, sheet, 6)) k += 1500; if (low && hits(r, low, 4)) k += 420; if (dock && hits(r, dock, 4)) k += 700; if (x < 190 && y < (layered() ? 226 : 180)) k += 90; if (x + w > W - 250 && y < 128) k += 90; // anzeigen oben links möglichst frei lassen
    if (!best || k < best.cost) best = { cost: k, n: a, dx: x - sx, dy: y - sy, x, y: y - pad };
  }
  return best || { cost: 1e9, n: a, dx: 40, dy: -50 };
}
function settle() {
  if ($('#panel').hidden) { held = null; if (room) aim(); return; }
  const c = cur(), a = sel || (marked.has(held?.n.item?.path) && held.n.parent === c ? held.n : c.kids.find(k => marked.has(k.item?.path))) || c;
  let v = { x: cam.tx, y: cam.ty, z: cam.tz }, side = room, best = fit(a, v); // am liebsten bleibt das bild stehen
  for (const s of a.tx < 0 ? [0, -1, 1] : [0, 1, -1]) { const q = view(s), f = fit(a, q); f.cost += s ? 130 : 60; if (f.cost < best.cost) { best = f; v = q; side = s; } }
  held = best; turn(v, side); $('#meters').classList.toggle('weg', best.x < 200 && best.y < 176); $('#ebene').classList.toggle('weg', best.x < 190 && best.y < 226); // unter der tafel wären die anzeigen nur unruhe
}
function damp(o, k, dt) { // weiches anfahren und bremsen
  const w = 6.2, x = o[k] - o['t' + k], v = o['v' + k], e = Math.exp(-w * dt), m = (v + w * x) * dt;
  o[k] = calm ? o['t' + k] : o['t' + k] + (x + m) * e; o['v' + k] = (v - w * m) * e;
}
const toWorld = (px, py) => [(px - vw() / 2) / cam.z + cam.x, (py - vh() / 2) / cam.z + cam.y];
const toScreen = (x, y) => [(x - cam.x) * cam.z + vw() / 2, (y - cam.y) * cam.z + vh() / 2];

// ---------- ebenen ----------
// alles bleibt flach. dahinter schwebt dieselbe form noch einmal, versetzt, durchsichtig und weich, wie in glas gespiegelt.
const stamp = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; };
const shade = () => stamp(192, 192, q => { q.shadowColor = INK; q.shadowBlur = 20; q.shadowOffsetX = 400; q.arc(-304, 96, 64, 0, 7); q.fill(); }); let DISC = shade();
const GLOW = stamp(96, 96, q => { const r = q.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, 'rgba(76,231,243,.75)'); r.addColorStop(.3, 'rgba(76,231,243,.34)'); r.addColorStop(1, 'rgba(76,231,243,0)'); q.fillStyle = r; q.fillRect(0, 0, 96, 96); });
function disc(x, y, r, lit) {
  const a = g.globalAlpha, o = r > 9 ? r * .3 : r * .5, R = r * 1.5; g.globalAlpha = a * (r > 9 ? .3 : .24); g.drawImage(DISC, x + o - R, y + o * 1.15 - R, R * 2, R * 2);
  g.globalAlpha = a; g.fillStyle = lit ? '#1cb4c2' : INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function echo(shape, dx, dy, color = INK) { // gespiegelte form, der rand läuft in drei stufen weich aus
  const a = g.globalAlpha; g.save(); g.translate(dx, dy); g.fillStyle = g.strokeStyle = color; g.lineJoin = 'round'; g.globalAlpha = a * .11; g.fill(shape); g.globalAlpha = a * .045; for (const w of [2.5, 5, 8]) { g.lineWidth = w; g.stroke(shape); } g.restore();
}
function glow(draw, w) { // leuchtende linie: dünner kern, breiter schein
  const a = g.globalAlpha; g.strokeStyle = CY; for (const [k, o] of [[w + 9, .1], [w + 5.5, .15], [w + 2.6, .26], [w, 1]]) { g.lineWidth = k; g.globalAlpha = a * o; draw(); } g.globalAlpha = a;
}
function spark(x, y, r) { const R = r * 4.6; g.drawImage(GLOW, x - R, y - R, R * 2, R * 2); g.fillStyle = CY; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x, y, r * .42, 0, 7); g.fill(); }

// ---------- hintergrund ----------
// blasse geflechte wachsen weit hinten, stehen eine weile und ziehen sich wieder ein
const branches = [], traces = []; // traces: auf der netzebene wachsen statt zweigen eckige leiterbahnen
function ghost(age = 0, net = false) {
  const R = Math.random, near = R() < .4, s = near ? 1.25 : .8, segs = [];
  const grow = (x, y, a, d, t, par) => { for (let i = 0, c = d ? 1 + Math.floor(R() * 3) : 3 + Math.floor(R() * 3); i < c; i++) {
    const b0 = d ? a + (i - (c - 1) / 2) * (net ? .8 : .62) + (R() - .5) * .3 : a + i * 6.283 / c + (R() - .5) * .7, b = net ? Math.round(b0 / .7854) * .7854 : b0, l = [112, 74, 46][d] * (.65 + R() * .6) * s, q = { x, y, ex: x + Math.cos(b) * l, ey: y + Math.sin(b) * l, t: t + R() * .8, d, par };
    segs.push(q); if (d < 2) grow(q.ex, q.ey, b, d + 1, q.t + .9, q);
  } };
  grow(0, 0, R() * 6.283, 0, 0, null);
  const way = []; for (let q = segs.filter(q => q.d === 2)[0]; q; q = q.par) way.unshift(q);
  return { x: R(), y: R(), near, segs, way, born: performance.now() - age * 1000, life: 18 + R() * 20 };
}
function backdrop() { // beim ebenenwechsel fliegt der eine hintergrund vorbei, während der andere aus der tiefe kommt
  const k = ride(), net = !!home.net; if (k >= 1) return weave(net, 1, 1);
  const out = Math.max(0, 1 - k * 1.8), into = clamp(k * 1.8 - .5, 0, 1), e = ease(k); weave(!net, out, dive.deep ? 1 + 3 * k * k : 1 - .6 * e); weave(net, into, dive.deep ? .4 + .6 * e : 2.4 - 1.4 * e);
}
function weave(net, fade, zoom) {
  if (fade <= .01) return; const ghosts = net ? traces : branches, W = vw(), H = vh(), M = 320, count = clamp(Math.round(W * H / 85000), 7, 22); while (ghosts.length < count) ghosts.push(ghost(4 + Math.random() * 14, net));
  const wrap = (v, m) => ((v % m) + m) % m;
  for (let i = 0; i < count; i++) {
    let o = ghosts[i], age = calm ? 9 : (now - o.born) / 1000; if (age > o.life) { o = ghosts[i] = ghost(0, net); age = 0; }
    const p = Math.min(age, (o.life - age) * 2.2), k = o.near ? .3 : .14, x = wrap(o.x * (W + M * 2) - cam.x * k, W + M * 2) - M, y = wrap(o.y * (H + M * 2) - cam.y * k, H + M * 2) - M;
    if (zoom !== 1) { const s = o.near ? zoom ** 1.5 : zoom; g.setTransform(dpr * s, 0, 0, dpr * s, dpr * W / 2 * (1 - s), dpr * H / 2 * (1 - s)); } // nahes fliegt schneller
    g.globalAlpha = clamp(p / 1.5, 0, 1) * fade; g.strokeStyle = `rgba(${GHOST},${(o.near ? .13 : .075) * DEEP})`; g.fillStyle = `rgba(${GHOST},${(o.near ? .16 : .095) * DEEP})`; g.lineWidth = o.near ? .6 : .45;
    const f = q => { const v = clamp((p - q.t) / .9, 0, 1); return v * (2 - v); };
    g.beginPath(); for (const q of o.segs) { const v = f(q); if (v) { g.moveTo(x + q.x, y + q.y); g.lineTo(x + q.x + (q.ex - q.x) * v, y + q.y + (q.ey - q.y) * v); } } g.stroke();
    g.beginPath(); const dot = (a, b, r) => { g.moveTo(a + r, b); g.arc(a, b, r, 0, 7); }; dot(x, y, o.near ? 4 : 2.8);
    for (const q of o.segs) { const v = f(q); if (v > .5) dot(x + q.ex, y + q.ey, (o.near ? [2.4, 1.8, 1.3] : [1.8, 1.4, 1])[q.d] * (v * 2 - 1)); } g.fill();
    // ab und zu läuft ein signal bis in die spitze
    const s = calm ? 9 : (age * .8 + i * 1.7) % 7, q = o.way[Math.floor(s)]; if (q && f(q) === 1) { const v = s % 1; g.globalAlpha *= .6; spark(x + q.x + (q.ex - q.x) * v, y + q.y + (q.ey - q.y) * v, o.near ? 1.7 : 1.2); }
  }
  if (zoom !== 1) g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
}

// ---------- zeichnen ----------
const pics = new Map(); let loading = 0;
function thumb(it) {
  const k = it.path + it.mtime; let p = pics.get(k);
  if (!p) { if (loading > 8) return null; p = new Image(); pics.set(k, p); loading++; p.onload = () => { p.t = performance.now(); loading--; }; p.onerror = () => { loading--; if (!p.again && WEBPIC.test(ext(it)) && it.size < 3e7) { p.again = 1; loading++; p.src = dm('file', it); } }; p.src = dm('thumb', it, 256); if (pics.size > 500) pics.delete(pics.keys().next().value); }
  return p.t ? p : null;
}
const expo = t => t >= 1 ? 1 : 1 - Math.pow(2, -9 * t);
function step(n, dt) {
  if (n.dead) { const t = clamp((now - n.end) / 240, 0, 1); n.grow = n.from * (1 - t * t); if (t >= 1) { n.grow = 0; dying.delete(n); } }
  else n.grow = calm ? 1 : clamp(expo((now - n.start) / 850), 0, 1) * (now >= n.start ? 1 : 0);
  n.wipe = n.dead ? n.grow : clamp((now - n.start - 230) / 260, 0, 1);
  const k = 1 - Math.exp(-dt * 7), f = n.long && n.open ? n.long / (Math.hypot(n.tx, n.ty) || 1) : 1;
  n.ox += (n.tx * f - n.ox) * k; n.oy += (n.ty * f - n.oy) * k;
  if (n.parent) { n.x = n.parent.x + n.ox * n.grow; n.y = n.parent.y + n.oy * n.grow; }
  const near = n === cur() || n.parent === cur() || n.open, k2 = 1 - Math.exp(-dt * 9);
  n.dim += ((near && !n.dead ? 1 : .3) - n.dim) * k2; n.lit += ((n === hover || n === sel || n === listed || marked.has(n.item?.path) ? 1 : 0) - n.lit) * (1 - Math.exp(-dt * 16));
  n.hub = (n.hub || 0) + ((n.open ? 1 : 0) - (n.hub || 0)) * k2;
}
function plate(x, y, w, h, fill, flip, wipe) {
  w *= wipe; if (w < 2) return; const s = flip ? -1 : 1, c = Math.min(8, w), p = new Path2D(); p.moveTo(x, y); p.lineTo(x + s * (flip ? w : w - c), y); p.lineTo(x + s * (flip ? w - c : w), y + h); p.lineTo(x, y + h); p.closePath();
  echo(p, 6, 7, fill === CY ? '#1fa9b6' : TAG); g.fillStyle = fill; g.fill(p);
}
// gekürzte namen laufen beim überfahren hin und her, bis alles einmal zu lesen war. an beiden enden bleiben sie kurz stehen
const roll = { n: null, t: 0 }, REST = .75, PACE = 60; // pause in s, tempo in punkten je s
function slide(n, room, text) { // um wie viel der volle name gerade verschoben ist, null: er passt
  if (n !== hover || calm || drag?.on) return null; const over = g.measureText(text).width - room; if (over < 2) return null; if (roll.n !== n) Object.assign(roll, { n, t: now }); return over * swing((now - roll.t) / 1000, over);
}
const swing = (t, over) => { const go = Math.max(.6, over / PACE), k = t % (2 * (REST + go)), e = x => x * x * (3 - 2 * x); return k < REST ? 0 : k < REST + go ? e((k - REST) / go) : k < 2 * REST + go ? 1 : 1 - e((k - 2 * REST - go) / go); };
function running(text, x, y, w, off, halo) { // der volle name in einem fenster von der breite des gekürzten
  g.save(); g.beginPath(); g.rect(x - 1, y - 24, w + 2, 48); g.clip(); g.textAlign = 'left'; if (halo) g.strokeText(text, x - off, y); g.fillText(text, x - off, y); g.restore();
}
function words(n, x, y, color, flip, w, h) { // text erscheint mit dem schild
  const full = fullName(n) + n.tail, off = n.wipe === 1 && n.text !== full ? slide(n, n.tw, full) : null; if (off !== null) { g.fillStyle = color; return running(full, flip ? x - 9 - n.tw : x + 9, y + 1, n.tw, off); }
  g.save(); g.beginPath(); g.rect(flip ? x - w * n.wipe : x, y - h, w * n.wipe, h * 2); g.clip();
  g.fillStyle = color; g.textAlign = flip ? 'right' : 'left'; g.fillText(n.text, flip ? x - 9 : x + 9, y + 1); g.restore();
}
const MAPPE = new Path2D('M0 -4H15L20 1H42V30H0Z');
function folder(x, y, s, out, fill) { // schräg stehende mappe, darüber schweben die umrisse der blätter
  g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, .34, 0, 1, 0, 0); echo(MAPPE, 6, 6);
  g.save(); g.lineWidth = 1; g.strokeStyle = '#aaa6a3';
  for (let i = 3; i > 0; i--) { const a = i * (5 + 4 * out); g.globalAlpha *= .86; g.beginPath(); g.moveTo(a * .9, -a - 4); g.lineTo(a * .9 + 30, -a - 4); g.lineTo(a * .9 + 40, -a + 5); g.lineTo(a * .9 + 40, -a + 22); g.stroke(); }
  g.restore(); g.fillStyle = fill; g.fill(MAPPE); g.restore();
}
function drawEdge(n) {
  const p = n.parent; if (!p || n.grow <= 0) return;
  const main = n.open || (n === sel);
  g.strokeStyle = n === sel || (n === hover && !n.open) ? '#27b9c6' : main ? MAIN : LINE; g.globalAlpha = main ? 1 : .35 + .65 * n.dim;
  const lw = (main ? 1.7 : 1.1) / Math.max(.55, cam.z), line = d => { g.beginPath(); g.moveTo(p.x, p.y + d); g.lineTo(n.x, n.y + d); g.stroke(); };
  if (n.open) { const c = g.strokeStyle; g.strokeStyle = 'rgba(34,28,40,.045)'; for (const k of [7, 4.5, 2.5]) { g.lineWidth = lw * k; line(4); } g.strokeStyle = c; }
  g.lineWidth = lw; line(0);
}
function drawNode(n) {
  if (n.grow <= .02) return;
  g.globalAlpha = n.dead ? n.grow : n.dim; g.textBaseline = 'middle'; const { x, y, flip } = n;
  const lit = n.lit > .5, taken = buffer?.some(i => i.path === n.item?.path);
  if (taken) g.globalAlpha *= .45; if (n.item?.hidden && !n.open) g.globalAlpha *= .55;
  if (n.type === 'drive' && n.hub < .5) return ring(n, lit);
  if (n.pic) return photo(n, lit);
  // punkt, wächst beim öffnen zur scheibe
  const small = n.type === 'file' ? 3.6 : 6, r = (small + ((n.type === 'home' ? 29 : 21) - small) * n.hub) * Math.min(1, n.grow * 1.4) * (1 + n.lit * .18);
  disc(x, y, r, lit && !n.open);
  if (n.lit > .02 || n.wait) { const a = n.wait ? now / 160 : 0; glow(() => { g.beginPath(); g.arc(x, y, r + 6, a, a + (n.wait ? 1.9 : 6.3 * n.lit)); g.stroke(); }, 1.5); }
  g.font = fontOf(n);
  if (n.hub > .5) { // offener knoten: nackter, fetter name neben der scheibe
    g.globalAlpha *= (n.hub - .5) * 2; g.font = `700 ${n.type === 'home' ? 24 : 19}px ${FONT}`; g.textAlign = 'left';
    g.strokeStyle = HALO; g.lineWidth = 9; g.lineJoin = 'round'; g.fillStyle = INK;
    const full = fullName(n) + n.tail, w = n.text === full ? 0 : g.measureText(n.text).width, off = w ? slide(n, w, full) : null; if (off !== null) return running(full, x + r + 11, y + 1, w, off, true);
    g.strokeText(n.text, x + r + 11, y + 1); g.fillText(n.text, x + r + 11, y + 1); return;
  }
  const s = flip ? -1 : 1;
  if (n.type === 'host') { g.strokeStyle = lit ? CY : INK; g.lineWidth = 1.6; hexa(x, y, 11.5 * Math.min(1, n.grow * 1.4)); g.stroke(); if (n.ms == null) g.globalAlpha *= .5; }
  if (n.type === 'dir' || n.type === 'host') { const w = n.tw + 24; plate(x + s * 12, y - 11, w, 22, lit ? CY : TAG, flip, n.wipe); words(n, x + s * 12, y, lit ? ON : DEEP > 1 && g.globalAlpha < .65 ? INK : PAPER, flip, w, 14); } // im dunkeln brauchen blasse schilder helle schrift
  else if (n.type === 'group') {
    folder(flip ? x - 54 : x + 9, y - 42, 1, n.lit, INK); const w = n.tw + 26, px = x + s * 58;
    plate(px, y - 11, w, 22, CY, flip, n.wipe); words(n, px, y, ON, flip, w, 14);
    if (n.sub && n.wipe > .5) { g.globalAlpha *= (n.wipe - .5) * 2; g.font = `500 11px ${FONT}`; g.textAlign = flip ? 'right' : 'left'; g.strokeStyle = HALO; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(n.sub, px + s * 10, y + 22); g.fillStyle = MAIN; g.fillText(n.sub, px + s * 10, y + 22); }
  } else {
    const w = n.tw + 18; if (lit) plate(x + s * 7, y - 10, w, 20, CY, flip, 1); words(n, x + s * 3, y, lit ? ON : INK, flip, w + 6, 14);
  }
}
// beim überfahren sprießen die nächsten zweige aus dem ende des schildes, nur dorthin, wo platz ist
function twigs(n) {
  if (!n.peek || n.lit < .05 || n.open || n.dead) return; const s = n.flip ? -1 : 1, px = s * (n.tw + 32), all = n.peek.dirs + n.peek.files, c = Math.min(9, all);
  if (!n.sprigs) {
    n.sprigs = []; const near = n.parent.boxes.filter((b, j) => n.parent.kids[j - 1] !== n), dirs = Math.min(n.peek.dirs, Math.max(Math.round(c * n.peek.dirs / all), n.peek.files ? 1 : c));
    for (let i = 0; i < c; i++) { const a = (i - (c - 1) / 2) * Math.min(.36, 2.3 / c); for (let l = 38 + rnd(n.key + i) * 30; l > 17; l -= 6) {
      const x = px + s * Math.cos(a) * l, y = Math.sin(a) * l, b = [Math.min(px, x), Math.min(0, y), Math.max(px, x), Math.max(0, y)]; if (near.some(q => hits(shift(b, n.tx, n.ty), q, 5))) continue; n.sprigs.push([x, y, i < dirs]); break;
    } }
  }
  const A = g.globalAlpha = clamp(n.lit * 1.3, 0, 1), x = n.x + px, y = n.y; g.lineWidth = 1.2; g.strokeStyle = '#27b9c6'; g.beginPath();
  for (const [ex, ey] of n.sprigs) { g.moveTo(x - s * 6, y); g.lineTo(x + (ex - px) * n.lit, y + ey * n.lit); } g.stroke();
  for (const [ex, ey, dir] of n.sprigs) { const qx = x + (ex - px) * n.lit, qy = y + ey * n.lit; if (dir) disc(qx, qy, 4); else { g.fillStyle = '#8a8582'; g.beginPath(); g.arc(qx, qy, 2.4, 0, 7); g.fill(); } } g.globalAlpha = A;
}
const arcAt = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
function ring(n, lit) {
  const { x, y } = n, r = 39 * Math.min(1, n.grow) * (1 - n.hub * .4); if (r < 5) return;
  const end = -Math.PI / 2 + Math.PI * 2 * n.used * n.wipe, arc = (cx, cy, a, b) => { g.beginPath(); g.arc(cx, cy, r, a, b); g.stroke(); }, A = g.globalAlpha;
  // spiegelbild des rings
  g.strokeStyle = INK; for (const [w, o] of [[14, .022], [10, .03], [6, .05]]) { g.lineWidth = w; g.globalAlpha = A * o; arc(x + 9, y + 11, 0, 7); g.globalAlpha = A * o * 1.5; arc(x + 9, y + 11, -Math.PI / 2, end); } g.globalAlpha = A;
  g.fillStyle = FACE; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = RIM; g.stroke();
  if (lit) glow(() => arc(x, y, -Math.PI / 2, end), 4.5); else { g.strokeStyle = INK; arc(x, y, -Math.PI / 2, end); }
  g.fillStyle = INK; g.textAlign = 'center'; g.font = `italic 700 40px ${FONT}`; g.fillText(n.item.name[0], x - 2, y - 4);
  if (n.net) { g.strokeStyle = lit ? CY : MAIN; g.lineWidth = 1.4; const q = calm ? 0 : now / 2600; for (let i = 0; i < 3; i++) arcAt(x, y, r + 9, q + i * 2.0944, q + i * 2.0944 + (n.off ? .25 : 1.1)); } // kreisende bögen: dieses laufwerk hängt am netz
  g.font = `600 10px ${FONT}`; g.fillText(n.off ? T('OFFLINE') : size(n.free), x, y + 21);
  g.font = `600 12px ${FONT}`; const vol = (n.vol || T('LAUFWERK')).toUpperCase(), brief = short(vol, 18), room = brief === vol ? 0 : g.measureText(brief).width, off = room ? slide(n, room, vol) : null; off === null ? g.fillText(brief, x, y + 54) : running(vol, x - room / 2, y + 54, room, off);
}
function photo(n, lit) {
  const { x, y } = n, s = n.grow, w = 104 * s, h = 76 * s, im = thumb(n.item), c = 12 * s, A = g.globalAlpha;
  const o = new Path2D(); o.moveTo(x - w / 2, y - h / 2); o.lineTo(x + w / 2 - c, y - h / 2); o.lineTo(x + w / 2, y - h / 2 + c); o.lineTo(x + w / 2, y + h / 2); o.lineTo(x - w / 2 + c, y + h / 2); o.lineTo(x - w / 2, y + h / 2 - c); o.closePath();
  const fade = im ? clamp((now - im.t) / 300, 0, 1) : 0, k = im ? Math.max(w / im.naturalWidth, h / im.naturalHeight) : 0;
  const pic = im && prefs.tint ? dyed(im) : im; if (im) { // winzige kopie, groß gezogen: das bild spiegelt sich unscharf dahinter
    pic.soft ??= stamp(20, 16, q => { const z = Math.max(16 / im.naturalWidth, 12 / im.naturalHeight), a = im.naturalWidth * z, b = im.naturalHeight * z; q.beginPath(); q.rect(2, 2, 16, 12); q.clip(); q.drawImage(pic, 10 - a / 2, 8 - b / 2, a, b); });
    g.globalAlpha = A * .34 * fade; g.drawImage(pic.soft, x - w * .625 + 9 * s, y - h * .667 + 10 * s, w * 1.25, h * 1.333); g.globalAlpha = A;
  } else echo(o, 9, 10);
  g.save(); g.fillStyle = BLANK; g.fill(o); g.save(); g.clip(o);
  if (im) { const iw = im.naturalWidth * k, ih = im.naturalHeight * k; g.globalAlpha = A * fade; g.drawImage(pic, x - iw / 2, y - ih / 2, iw, ih); }
  g.restore(); if (lit) glow(() => g.stroke(o), 3); else { g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(o); } g.restore();
  g.font = `500 11px ${FONT}`; g.textAlign = 'center'; g.fillStyle = INK; if (n.wipe > .5) { const off = n.label.length > 17 ? slide(n, w, n.label) : null; off === null ? g.fillText(short(n.label, 17), x, y + 50) : running(n.label, x - w / 2, y + 50, w, off); }
}
const RAYS = [[-2.62, 5200], [2.02, 4200], [.63, 5200], [-.52, 4600]];
let last = performance.now(), dpr = 1;
const broken = new Set();
function safe(fn, ...a) { // ein fehler in einer zeichnung darf nie das ganze bild anhalten. sie bleibt dann weg, der rest läuft weiter
  if (broken.has(fn)) return; try { fn(...a); } catch (x) { broken.add(fn); console.error(fn.name, x); g.reset(); g.setTransform(dpr, 0, 0, dpr, 0, 0); }
}
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000); last = t; now = performance.now();
  if (home && !stage?.dark) {
    dpr = devicePixelRatio; const w = Math.round(vw() * dpr), h = Math.round(vh() * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    for (const k of ['x', 'y', 'z']) damp(cam, k, dt);
    step(home, dt); for (const p of path) for (const k of p.kids) step(k, dt); for (const d of [...dying]) step(d, dt);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(dpr, 0, 0, dpr, 0, 0); safe(backdrop); safe(stream); safe(farTree); safe(flyby, false); pileK = calm ? +!!pile : pileK + ((pile && !(pile.done && pile.at?.live) ? 1 : 0) - pileK) * (1 - Math.exp(-dt * 11)); if (!pile || pile.down) paintTree(w, h); safe(flyby, true); safe(drawRim); safe(scramble, w, h);
  }
}
function paintTree(w, h) {
    const all = [...path.flatMap((p, i) => i ? p.kids : [p, ...p.kids]), ...dying];
    g.setTransform(cam.z * dpr, 0, 0, cam.z * dpr, w / 2 - cam.x * cam.z * dpr, h / 2 - cam.y * cam.z * dpr);
    // lange linien laufen aus dem bild, wie auf dem vorbild
    g.strokeStyle = RAY; g.lineWidth = 1.1 / cam.z; g.globalAlpha = 1;
    path.forEach((p, i) => { for (const [a, l] of i ? RAYS.slice(i % 3, i % 3 + 1) : RAYS) { const q = l * (i ? p.hub : p.grow); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); g.stroke(); } });
    all.forEach(drawEdge);
    // ein impuls läuft den offenen ast entlang
    if (path.length > 1 && !calm) { const s = now / 900 % path.length, i = Math.floor(s) + 1, a = path[i - 1], b = path[i]; if (b) { const f = s % 1; g.globalAlpha = 1; spark(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 3); } }
    g.globalAlpha = 1; g.save(); listLine();
    const P = $('#panel'); if (held && !P.hidden) { // die tafel hängt am knoten, eine leitlinie verbindet beide
      const [sx, sy] = toScreen(held.n.x, held.n.y), pw = P.offsetWidth, ph = P.offsetHeight, snap = v => Math.round(v * dpr) / dpr;
      const px = snap(clamp(sx + held.dx, 14, Math.max(14, vw() - pw - 14))), py = snap(clamp(sy + held.dy, 60, Math.max(60, vh() - 56 - ph))), at = `translate(${px}px,${py}px)`; if (P.style.transform !== at) P.style.transform = at;
      if (sel) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0); const f = expo((now - lookAt) / 420), a = Math.min(1, f * 2), b = Math.max(0, f * 2 - 1); let mx, my, ex, ey;
        if (px > sx) { ex = px; ey = my = py + 18; mx = ex - Math.min(26, (ex - sx) / 2); } else if (px + pw < sx) { ex = px + pw; ey = my = py + clamp(sy - py, 60, ph - 40); mx = ex + Math.min(26, (sx - ex) / 2); }
        else { ex = mx = clamp(sx, px + 40, px + pw - 40); ey = sy < py ? py + 18 : py + ph; my = ey + Math.sign(sy - ey) * Math.min(20, Math.abs(sy - ey) / 2); }
        g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (mx - sx) * a, sy + (my - sy) * a); if (b) g.lineTo(mx + (ex - mx) * b, my + (ey - my) * b); g.stroke();
      }
    }
    g.restore(); all.forEach(twigs); g.globalAlpha = 1;
    all.sort((a, b) => (a === hover) - (b === hover)).forEach(drawNode);
    g.globalAlpha = 1;
    if (drag?.node && drag.on) { const [mx, my] = toWorld(drag.mx, drag.my); g.strokeStyle = CY; g.lineWidth = 2.5; g.beginPath(); g.moveTo(drag.node.x, drag.node.y); g.lineTo(mx, my); g.stroke(); g.fillStyle = CY; g.beginPath(); g.arc(mx, my, 9, 0, 7); g.fill(); g.drawImage(GLOW, mx - 30, my - 30, 60, 60); }
}

// ---------- rahmen und anzeigen ----------
// der rahmen wird in jedem bild über die äste gezeichnet. als svg über der zeichenfläche hat ihn chromium auf dem tablet in jedem bild neu gerastert, das kostete fast die hälfte der zeit
let rim = null;
function frameLines() {
  // die fläche reicht bis an den fensterrand. rechts taucht die linie dann unter den fensterknöpfen durch
  const w = vw(), m = w / 2, t = tray(w), o = navigator.windowControlsOverlay, a = o?.visible && $('#drag').offsetHeight && o.getTitlebarAreaRect(), d = a ? Math.max(6, a.y + a.height - 7) : 0, c = a ? Math.max(m + t + 22, a.x + a.width - $('#screen').offsetLeft - 22 - d) : 0;
  const right = a ? `H${c}l${d} ${d}H${w - 46}L${w - 14} ${46 + d}` : `H${w - 54}L${w - 14} 53`, P = d => new Path2D(d), u = bar() - 34, h = vh() - u; // u: um so viel ist die untere leiste für finger höher
  rim = { w, h: h + u, bar: bar(), lines: [[P(`M0 15H${m - t}l15 27H${m + t}l15 -27${right}V${h * .4}M0 ${h - 44}H${w * .36}l16 9M${w} ${h - 44}H${w * .74}l-14 9M${w} ${h - 38}H${w * .76}`), 1.5], [P(`M0 ${h - 38}H${w * .34}`), 1], [P(`M18 10v10M${w - 72} ${10 + d}v10M24 ${h - 48}v14M${w - 90} ${h - 48}l-6 14`), 5]] };
}
const dots = { s: 0, p: null };
const rgba = (hex, a) => { if (hex.length === 4) hex = '#' + [...hex.slice(1)].map(c => c + c).join(''); return `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`; };
function drawRim() {
  if (!rim) return; const { w, h } = rim; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
  const night = DEEP > 1, haze = (c, a) => { const k = g.createLinearGradient(0, 0, 0, 68); k.addColorStop(.55, rgba(c, a)); k.addColorStop(1, rgba(c, 0)); g.fillStyle = k; g.fillRect(0, 0, w, 68); };
  g.globalCompositeOperation = 'destination-out'; haze('#000', .94); g.globalCompositeOperation = 'source-over'; if (night) haze(HAZE, .3); // hier verblassen die äste unter der kopfzeile, der hintergrund läuft durch
  g.strokeStyle = INK; g.lineJoin = 'miter'; g.lineCap = 'butt'; for (const [p, lw] of rim.lines) { g.lineWidth = lw; g.stroke(p); }
  { // punktraster statt fläche
    const s = Math.max(2, Math.round(2.5 * dpr)), key = s + (night ? 'n' : 't'); if (dots.s !== key) { dots.s = key; dots.p = g.createPattern(stamp(s * 2, s * 2, q => { q.fillStyle = night ? '#9fd6d8' : '#6d6864'; for (const [x, y] of [[.5, .5], [1.5, 1.5]]) { q.beginPath(); q.arc(x * s, y * s, s * .34, 0, 7); q.fill(); } }), 'repeat'); }
    const y = Math.round((h - rim.bar) * dpr); g.setTransform(1, 0, 0, 1, 0, y); g.globalAlpha = night ? .3 : .42; g.fillStyle = dots.p; g.fillRect(0, 0, cv.width, cv.height - y); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  } g.globalAlpha = 1;
}

// ---------- tabs ----------
// jeder tab ist sein pfad aus karten. der offene liegt in der mulde, die anderen hängen blass links und rechts unter der linie.
// die reihe ist ein kreis: beim wechsel rücken alle nach, die karten fahren nacheinander los.
const tray = w => Math.min(w * .27, 430), GAP = 3, SLIT = 13, PAD = 10, SEP = PAD * 2 + 6;
const tabName = t => (t.path.findLast(n => n.type === 'dir' || n.type === 'drive') || t.path[0]).label;
let tabSig = '', hot = -1, coolT, pathSig = '';
function deal(t) { // karten eines tabs an seinen pfad angleichen
  if (!t.el) { t.el = el('div', 'pfad'); t.box = el('div', 'box'); t.el.append(t.box); t.cards = []; $('#trail').append(t.el); }
  const old = t.cards; let same = true;
  t.cards = t.path.map((n, d) => {
    const label = n.type === 'group' ? say(n) : say(n).toUpperCase(); same &&= old[d]?.key === n.key && old[d].label === label; if (same) return old[d];
    const e = el('button', 'card'), s = el('span', '', label), x = el('i', 'x', '×'); e.append(s, x); e.title = n.item?.path || label; t.el.append(e);
    e.onclick = v => { cv.focus(); if (v.target === x) closeTab(t); else if (t === tab) open(path[d]); else goTab(t); };
    e.onmousedown = v => { if (v.button === 1) v.preventDefault(); }; e.onauxclick = v => { if (v.button === 1) closeTab(t); };
    const k = { key: n.key, label, e }; e.onpointerenter = () => { clearTimeout(coolT); if (t === tab && hot !== t.cards.indexOf(k)) { hot = t.cards.indexOf(k); showTabs(); } }; e.onpointerleave = () => { clearTimeout(coolT); coolT = setTimeout(() => { hot = -1; showTabs(); }, 140); };
    return Object.assign(k, { w: Math.min(190, Math.ceil(s.offsetWidth) + 26), fresh: true });
  });
  for (const c of old) if (!t.cards.includes(c)) { c.e.classList.add('gone'); setTimeout(() => c.e.remove(), 300); }
}
function lay(t, x, y, ws, side, sc = []) { // sc: größe je karte
  const c = t.cards, was = t.side, moved = was !== undefined && was !== side, right = x > (t.x ?? x), wrap = moved && was && side; let at = x;
  if (wrap) anim(t.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 700 });
  c.forEach((k, i) => {
    const w = ws[i], z = sc[i] || 1, put = (px, py) => { k.e.style.transform = `translate(${px}px,${py + (coarse.matches ? 14 : 11) * (1 - z)}px) scale(${z})`; k.e.style.width = w / z + 'px'; };
    if (k.fresh || wrap) { k.e.style.transition = 'none'; put(k.fresh && i && was !== undefined ? c[i - 1].x : at, k.fresh && was === undefined ? -30 : y); k.e.offsetWidth; k.e.style.transition = ''; k.fresh = false; }
    k.e.style.transitionDelay = moved && !wrap ? (right ? c.length - 1 - i : i) * 42 + 'ms' : '0ms';
    k.e.style.opacity = w ? 1 : 0; k.e.style.zIndex = side ? i : c.length - i; k.e.classList.toggle('end', i === c.length - 1); put(at, y); k.x = at; k.mid = at + w / 2; if (w) at += w + GAP;
  });
  const b = t.box.style, hold = was === undefined || wrap; if (hold) b.transition = 'none'; b.transform = `translate(${x - PAD}px,15px)`; b.width = at - x - GAP + PAD * 2 + 'px'; if (hold) { t.box.offsetWidth; b.transition = ''; }
  t.el.classList.toggle('on', !side); t.x = x; t.side = side;
}
const sum = a => a.reduce((x, v) => x + (v ? v + GAP : 0), 0);
function press(ws, room) { // zu langer pfad: die letzten ordner bleiben ganz lesbar, die davor werden schmale streifen
  if (sum(ws) <= room) return ws; const n = ws.length - 1, last = Math.min(ws[n], room * .6), slit = clamp((room - last) / Math.max(1, n) - GAP, 3, SLIT), out = [...Array(n).fill(slit), last]; let left = room - sum(out);
  for (let i = n - 1; i >= 0 && ws[i] - slit <= left; i--) { left -= ws[i] - slit; out[i] = ws[i]; } return out;
}
function showTabs() {
  if (!tab) return; tab.path = path; const w = vw(), t = tray(w), m = w / 2, n = tabs.length, i = tabs.indexOf(tab);
  const ps = tab.id + path.map(p => p.key).join('>'); if (ps !== pathSig) { pathSig = ps; hot = -1; }
  const sig = [w, hot, LANG, tab.id, ...tabs.map(o => o.id + ':' + o.path.map(p => p.key + p.label).join('>'))].join('|'); if (sig === tabSig) return; tabSig = sig; tabs.forEach(deal);
  // der offene ordner steht größer da als sein weg dorthin, unter dem zeiger wächst jede karte. sie bleibt dabei an ihrer stelle
  const cs = tab.cards, end = cs.length - 1, on = hot >= 0 && hot <= end && cs[hot].mid !== undefined, sc = cs.map((_, k) => k === (on ? hot : end) ? 1.18 : k === end ? 1 : .86), full = cs.map((c, k) => c.w * sc[k]), room0 = 2 * t - 132;
  let mid; if (on && hot < end) { const rest = press(full.filter((_, k) => k !== hot), room0 - full[hot] - GAP); mid = [...rest.slice(0, hot), full[hot], ...rest.slice(hot)]; } else mid = press(full, room0);
  const long = sum(mid) - GAP; lay(tab, on ? clamp(cs[hot].mid - mid[hot] / 2 - sum(mid.slice(0, hot)), m - t + 24, Math.max(m - t + 24, m + t - (coarse.matches ? 90 : 70) - long)) : m - long / 2, 11, mid, 0, sc); tab.el.style.zIndex = 60;
  const ring = tabs.map((o, j) => ({ o, d: (j - i + n) % n, j })).filter(q => q.d).sort((a, b) => a.d - b.d), R = Math.ceil((n - 1) / 2), isR = q => n === 2 ? q.j > i : q.d <= R;
  for (const side of [-1, 1]) {
    const list = ring.filter(q => isR(q) === side > 0).map(q => q.o), x0 = side < 0 ? 42 : m + t + 32, x1 = side < 0 ? m - t - 16 : w - 88, room = x1 - x0; if (!list.length) continue;
    const ws = list.map(o => o.cards.map(c => Math.min(c.w, 150))), all = () => ws.reduce((a, v) => a + sum(v) + SEP, -SEP), far = list.map((_, k) => k); if (side > 0) far.reverse();
    for (const k of far) if (all() > room) ws[k] = ws[k].map((v, c, a) => c === a.length - 1 ? Math.min(v, 118, room - 3 * (SLIT + GAP) - GAP) : c >= a.length - 4 ? SLIT : 0); // weit außen zuerst: vorfahren werden zu schmalen streifen
    let at = 0; const xs = ws.map(v => { const x = at; at += sum(v) + SEP; return x; }), over = xs.length > 1 && at - SEP > room ? (room - sum(ws[ws.length - 1])) / xs[xs.length - 1] : 1, base = over < 1 || side > 0 ? x0 : x1 - (at - SEP); // reicht auch das nicht, überlappen die tabs wie ein fächer
    list.forEach((o, k) => { lay(o, base + xs[k] * over, 18, ws[k], side); o.el.style.zIndex = k + 1; });
  }
  $('#prev').hidden = $('#next').hidden = n < 4; $('#next').style.left = w - 74 + 'px'; $('#shut').hidden = n < 2; const bw = coarse.matches ? 38 : 28; $('#shut').style.left = m + t - 6 - 2 * bw + 'px'; $('#plus').style.left = m + t - 6 - bw + 'px';
}
const turnTabs = d => goTab(tabs[(tabs.indexOf(tab) + d + tabs.length) % tabs.length]);
let wheelAt = 0; $('#trail').addEventListener('wheel', e => { if (performance.now() - wheelAt < 260) return; wheelAt = performance.now(); turnTabs(e.deltaY > 0 ? 1 : -1); }, { passive: true });
$('#prev').onclick = () => { turnTabs(-1); cv.focus(); }; $('#next').onclick = () => { turnTabs(1); cv.focus(); };
let tabId = 0;
const newTree = net => { const h = net === true ? node('home', 'netz', 'NETZWERK', null, { net }) : node('home', 'home', 'HOME', null); h.open = 1; return h; };
function addTab(h, p = [h]) { const t = { id: ++tabId, home: h, path: p }; tabs.splice(tabs.indexOf(tab) + 1, 0, t); return t; }
const newTab = () => goTab(addTab(newTree()));
function goTab(t, still) { // still: der baum steht schon fertig da, etwa aus dem ebenenstapel
  if (t === tab || closeAsk) return; if (tab && !still) chime('tab'); cur().keep = null; token++; showNames(null); closeFind(true); marked.clear(); look(null); hover = null; drag = null; dying.clear(); dive = null;
  if (tab) Object.assign(tab, { home, path, cam: { ...cam } }); tab = t; ({ home, path } = t); if (t.cam) Object.assign(cam, t.cam); room = 0;
  if (!still) regrow();
  if (!home.kids.length) { Object.assign(cam, { x: 0, y: 0, z: .45, vx: 0, vy: 0, vz: 0 }); return open(home); }
  stretch(); aim(); if (!t.cam) Object.assign(cam, { x: cam.tx, y: cam.ty, vx: 0, vy: 0 }); cam.z = cam.tz * .8; if (still) Object.assign(cam, { x: cam.tx, y: cam.ty, z: cam.tz, vx: 0, vy: 0, vz: 0 }); hud(); return refresh();
}
function regrow() { // das geflecht baut sich von HOME bis zum offenen ast wieder auf
  const s = performance.now(); path.forEach((p, d) => { p.wait = false; p.kids.forEach((k, i) => { k.grow = k.lit = 0; k.start = s + (path.includes(k) ? d * 90 : d * 90 + 70 + i * Math.min(16, 300 / p.kids.length)); }); }); home.start = s; typing(path.flatMap(p => p.kids));
}
function closeTab(t) { if (tabs.length < 2 || closeAsk) return; const i = tabs.indexOf(t); if (t === tab) goTab(tabs[i + 1] || tabs[i - 1]); tabs.splice(tabs.indexOf(t), 1); if (t.el) { t.el.classList.add('bye'); setTimeout(() => t.el.remove(), 300); } showTabs(); }
function openTab(n, front) { // der ast bis zu diesem ordner wird in den neuen tab übernommen
  if (!n || (n.type !== 'dir' && n.type !== 'drive')) return; const at = path.indexOf(n), line = at >= 0 ? path.slice(0, at + 1) : [...path.slice(0, path.indexOf(n.parent) + 1), n], p = [];
  const twin = (o, par) => ({ ...o, parent: par, kids: [], open: 0, hub: 0, long: 0, lit: 0, wait: false });
  line.forEach((o, i) => { let c = i ? p[i - 1].kids.find(k => k.key === o.key) : twin(o, null); if (!c) p[i - 1].kids.push(c = twin(o, p[i - 1])); c.open = 1; p.push(c); if (i < line.length - 1) c.kids = o.kids.map(k => twin(k, c)); else { c.items = null; c.boxes = null; } });
  const t = addTab(p[0], p); if (front) goTab(t); else { chime('tab'); showTabs(); }
}

// ---------- ordner unten rechts ----------
let shorts = null; // [{ name, path }], beim ersten start die üblichen ordner
const same = (a, b) => caseKey(trimSep(a)) === caseKey(trimSep(b));
const within = (p, dir) => same(p, dir) || caseKey(p).startsWith(caseKey(inDir(dir)));
// auf welchem laufwerk etwas liegt. verschieben geht nur innerhalb eines laufwerks
const driveOf = p => WIN ? (p.startsWith('\\\\') ? p.split('\\').slice(2, 4).join('\\') : p[0]).toLowerCase() : home?.kids.filter(k => k.type === 'drive' && within(p, k.item.path)).sort((a, b) => b.item.path.length - a.item.path.length)[0]?.item.path || '/';
function keepShorts() { api.settings({ shortcuts: shorts }).catch(x => note(x.message)); showShorts(); }
function addShort(it) { if (shorts.some(s => same(s.path, it.path))) return note('Liegt schon unten rechts.'); shorts.push({ name: it.name, path: it.path }); keepShorts(); }
function showShorts() {
  if (!shorts) return; const d = dirNode();
  const list = shorts.map(s => { const b = el('button', 'short' + (d && same(d.item.path, s.path) ? ' on' : '')), x = el('i', 'x', '×'); b.append(el('span', '', /^(desktop|dokumente|downloads|bilder|musik|videos|kamera)$/.test(s.name) ? T(s.name.toUpperCase()) : s.name.toUpperCase()), x); b.title = s.path; b.path = s.path;
    b.onclick = v => { cv.focus(); if (v.target === x) { shorts = shorts.filter(o => o !== s); keepShorts(); } else jump(s.path); }; b.onmousedown = v => { if (v.button === 1) v.preventDefault(); }; b.onauxclick = async v => { if (v.button === 1 && !closeAsk) { await newTab(); jump(s.path); } }; return b; });
  if (d && !shorts.some(s => same(s.path, d.item.path))) { const b = el('button', 'add', T('+ MERKEN')); b.title = T('Diesen Ordner hier ablegen'); b.onclick = () => { cv.focus(); addShort(d.item); }; list.unshift(b); }
  $('#shorts').replaceChildren(...list);
}
// der ast wächst von HOME aus stufe für stufe bis zum ordner
async function jump(p) { via = p; try { await leap(p); } finally { via = null; } }
async function leap(p) {
  if (closeAsk) return; const here = path.find(n => n.item && n.type !== 'group' && same(n.item.path, p)); if (here) return open(here);
  if (layered() && inNet(p) !== !!home.net) await plunge(); // das ziel liegt auf der anderen ebene
  let n = home.kids.filter(k => (k.type === 'drive' || k.type === 'dir' || k.type === 'host') && within(p, k.item.path)).sort((a, b) => b.item.path.length - a.item.path.length)[0];
  while (n) { await open(n); if (cur() !== n) return; if (n.type !== 'group' && same(n.item.path, p)) return; if (n.rows) { const i = n.rows.find(i => i.dir && within(p, i.path)); if (!i) break; n = twig(n, i); continue; } n = n.kids.find(k => k.type === 'dir' && within(p, k.item.path)) || n.kids.find(k => k.type === 'group' && k.items.some(i => i.dir && within(p, i.path))); }
  note('Diesen Ordner gibt es hier nicht mehr.');
}
$('#gear').onclick = () => { cv.focus(); setup(); }; $('#ebene').onclick = () => { cv.focus(); hopTo(); }; $('#plus').onclick = newTab; $('#shut').onclick = () => closeTab(tab);
function hud() {
  const d = dirNode(), l = d ? itemsOf(d) : [], c = cur(), ds = d ? l.filter(i => i.dir).length : home.kids.filter(k => k.type === 'drive').length, fs = l.length - (d ? ds : 0), sz = l.reduce((a, i) => a + (i.dir ? 0 : i.size), 0);
  const bar = (n, k) => clamp(Math.log10(n + 1) * k, 0, 1) * 134;
  const rows = d ? [['ORDNER', ds, bar(ds, .4)], ['DATEIEN', fs, bar(fs, .28)], ['UMFANG', size(sz), bar(sz, .09)]] : home.net ? [['LAUFWERKE', ds, bar(ds, .8)], ['RECHNER', home.kids.length - ds, bar(home.kids.length - ds, .8)], ['ANTWORT', (l => l.length ? ms(Math.min(...l)) : '–')(home.kids.map(k => k.ms).filter(v => v != null)), 40]] : [['LAUFWERKE', ds, bar(ds, .8)], ['ÄSTE', home.kids.length, bar(home.kids.length, .6)], ['TIEFE', 0, 6]];
  const box = $('#meters'); if (!box.children.length) rows.forEach(() => { const r = el('div'); r.append(el('span'), el('b'), el('i')); box.append(r); });
  rows.forEach(([a, b, w], i) => { const [s, v, f] = box.children[i].children; s.textContent = T(a); v.textContent = b; f.style.width = w + 'px'; });

  showLayer(); showTabs(); document.title = say(c) + ' – File-Pass';
  const o = []; const add = (t, f, on) => { const b = el('button', on ? 'on' : '', T(t)); b.onclick = f; o.push(b); };
  if (path.length > 1) add('ZURÜCK', back);
  if (d) {
    add('NEUER ORDNER', newFolder); if (!isList(c)) add('NACH ' + sort, () => { const s = ['NAME', 'DATUM', 'GRÖSSE']; sort = s[(s.indexOf(sort) + 1) % 3]; cutTo(path.indexOf(d)); d.kids.forEach(kill); d.kids = []; refresh(false); });
    if (c.type !== 'home') add(isList(c) ? 'ALS GEFLECHT' : 'ALS LISTE', () => toggleList(c)); add('EXPLORER', () => api.reveal(d.item.path));
    if (buffer && !busy) { add('HIERHER KOPIEREN', () => put('copy', buffer, d.item.path), 1); if (buffer.every(i => driveOf(i.path) === driveOf(d.item.path))) add('HIERHER VERSCHIEBEN', () => put('move', buffer, d.item.path), 1); }
  }
  else if (c.type === 'group') add(isList(c) ? 'ALS GEFLECHT' : 'ALS LISTE', () => toggleList(c));
  $('#gear span').textContent = T('EINSTELLUNGEN'); $('.ruf').textContent = T('SUCHE'); $('#find').placeholder = d ? short(d.label.toUpperCase(), 20) : T('ALLE LAUFWERKE'); showList();
  $('#cmds').replaceChildren(...o); showShorts(); showBuffer();
}
function tafel(tab, cls = '') { const f = document.createDocumentFragment(), b = el('div', 'body'); f.append(el('div', 'tab', !tab || /\d/.test(tab) ? tab : T(tab)), b); return { f, b, cls }; }
function showBuffer() {
  const s = $('#buffer'), was = s.hidden; s.hidden = !buffer; if (!buffer) return;
  const { f, b } = tafel(T('ZWISCHENABLAGE  {0}', buffer.length)); b.append(...buffer.slice(0, 4).map(i => el('p', '', i.name))); if (buffer.length > 4) b.append(el('p', '', T('… und {0} weitere', buffer.length - 4)));
  const a = el('div', 'acts'), x = el('button', '', T('LEEREN')); x.onclick = () => { buffer = null; hud(); }; a.append(x); b.append(a);
  s.className = 'tafel cy'; s.replaceChildren(f); if (was) anim(s, [{ clipPath: 'inset(-10px 100% -10px -10px)' }, { clipPath: 'inset(-10px)' }], { duration: 500 });
}

// ---------- tafel zur datei ----------
let lookAt = 0;
function mesh(share) { // dreiecksnetz, die türkise fläche zeigt den anteil am ordner
  const n = 5, s = 17; let d = '', q = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x * s, b = y * s; if (x + y < n + 1) d += `M${a} ${b}h${s}v${s}h${-s}zM${a} ${(x + y) % 2 ? b : b + s}l${s} ${(x + y) % 2 ? s : -s}`; }
  const side = Math.sqrt(clamp(share, .004, 1)) * n * s; q = `<rect x="0" y="${n * s - side}" width="${side}" height="${side}" fill="${CY}"/>`;
  const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('viewBox', `-1 -1 ${n * s + 2} ${n * s + 2}`); v.setAttribute('width', 104); v.innerHTML = q + `<path d="${d}" fill="none" stroke="#8d8986" stroke-width=".9"/>`; return v;
}
function bars(list) { const b = el('div', 'bars'); for (const [k, v] of list) { const s = el('span', '', /\d/.test(k) ? k : T(k)); const x = el('b', '', v); x.title = v; s.append(x); b.append(s); } return b; }
// ---------- namensliste ----------
// was in einer mappe steckt, steht beim überfahren schon daneben. ein klick auf den namen führt direkt hin.
let listed = null, nameT;
function showNames(n) {
  clearTimeout(nameT); const p = $('#names'); if (n === listed) return; listed = n; if (!n) { p.hidden = true; return; }
  const all = n.items, dirs = all.every(i => i.dir), cols = clamp(Math.ceil(all.length / 20), 1, 3), max = all.length > 60 ? 59 : 60, { f, b } = tafel(T(dirs ? '{0} ORDNER' : '{0} DATEIEN', all.length)), grid = el('div', 'names'); grid.style.gridTemplateRows = `repeat(${Math.ceil(Math.min(60, all.length) / cols)}, auto)`;
  for (const i of all.slice(0, max)) { const x = el('button', i.dir ? 'dir' : '', i.name); x.title = i.name; x.onclick = () => { cv.focus(); reach(n, i); }; grid.append(x); }
  if (all.length > max) grid.append(el('p', '', T('… und {0} weitere', all.length - max)));
  b.append(grid); p.style.width = cols * 190 + 40 + 'px'; p.replaceChildren(f); p.hidden = false;
  const o = fit(n, { x: cam.x, y: cam.y, z: cam.z }, p), [x, y] = toScreen(n.x, n.y); p.style.transform = `translate(${Math.round(x + o.dx)}px,${Math.round(y + o.dy)}px)`; gap = way(hand);
  anim(p, [{ clipPath: 'inset(-20px -20px 100% -20px)' }, { clipPath: 'inset(-20px)' }], { duration: 380 });
}
let plan = null, gap = 0, hand = [0, 0];
const way = ([x, y]) => { const r = $('#names').getBoundingClientRect(); return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); };
function hoverTo(n) {
  if (n === hover) return; hover = n; if (n) chime('hover'); clearTimeout(nameT); plan = null;
  if (n?.type === 'group' && !n.open) { plan = () => { plan = null; if (hover === n && !drag?.on && !closeAsk) showNames(n); }; nameT = setTimeout(plan, listed ? 120 : 170); }
  else if (listed) { plan = () => { plan = null; showNames(null); }; nameT = setTimeout(plan, 450); }
}
// läuft der zeiger auf die offene liste zu, bleibt sie stehen, auch wenn er unterwegs andere mappen streift
function toward(x, y) {
  hand = [x, y]; if (!listed) return; const d = way(hand);
  if (plan && d < gap - .5) { clearTimeout(nameT); nameT = setTimeout(plan, hover ? 320 : 450); } gap = d;
}
$('#names').onpointerenter = () => { clearTimeout(nameT); plan = null; }; $('#names').onpointerleave = () => { clearTimeout(nameT); nameT = setTimeout(() => showNames(null), 300); };
async function reach(n, it) { // durch die mappen bis zum eintrag
  while (n) { await open(n); if (cur() !== n) return; if (n.rows) return pickRow(n, it); const k = n.kids.find(k => k.item?.path === it.path); if (k) { if (k.type === 'dir') return open(k); look(k); return settle(); } n = n.kids.find(k => k.type === 'group' && k.items.some(i => i.path === it.path)); }
}

// ---------- listenansicht ----------
// jeder offene ordner und jede mappe lässt sich als liste zeigen. gezeichnet werden nur die sichtbaren zeilen.
const asLists = new Set(), ROW = 24;
const listId = n => { if (n.item) return n.item.path; let p = n.parent; while (p && !p.item) p = p.parent; return (p?.item.path || 'home') + '|' + n.key; };
const isList = n => n.type !== 'home' && asLists.has(listId(n));
const listW = n => Math.round(Math.min(n.lw || 680, 680, vw() * .46));
function needW(n) { // nur so breit wie der längste name
  g.font = `700 13px ${FONT}`; let w = 0; for (const s of n.rows.map(i => i.name).sort((a, b) => b.length - a.length).slice(0, 40)) w = Math.max(w, g.measureText(s).width); return Math.max(400, Math.ceil(w) + 304);
}
const leftward = n => n.tx < 0; // die liste erscheint auf der seite, auf der die äste waren
let leaving = null, sheetOf = null, sheetT = 0, rowSig = '';
function toggleList(n) {
  chime('tap'); const id = listId(n); if (!asLists.delete(id)) asLists.add(id);
  api.settings({ lists: [...asLists].slice(-300) }).catch(x => note(x.message)); open(n);
}
function twig(n, it) { n.keep = it.path; setKids(n, n.rows.filter(i => i.path === it.path).map(leaf)); stretch(); return n.kids[0]; }
function fold() { const n = cur(); if (!n.rows || !n.keep) return; n.keep = null; setKids(n, []); stretch(); aim(); }
function pickRow(n, it, info) { // ordner öffnen, bei dateien wächst ihr zweig und trägt die tafel
  n.at = n.rows.findIndex(i => i.path === it.path); if (n.at < 0) return; if (it.dir && !info) return open(twig(n, it)); if (sel?.item.path === it.path) return;
  const k = twig(n, it); turn(view(0), 0); look(k); settle(); showRow(n);
}
function showList() {
  const p = $('#liste'), n = cur(); if (!isList(n) || !n.rows) { // die liste klappt zum knoten hin ein, bevor die äste kommen
    if (sheetOf) { leaving = sheetOf; sheetOf = null; anim(p, [{ clipPath: 'inset(-20px)', opacity: 1 }, { clipPath: leftward(sheetOf || leaving) ? 'inset(-20px -20px -20px 100%)' : 'inset(-20px 100% -20px -20px)', opacity: .4 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { if (!sheetOf) { p.hidden = true; leaving = null; } }; } return;
  }
  const all = n.rows, fresh = sheetOf !== n, dirs = all.filter(i => i.dir).length;
  if (fresh) {
    const { f, b } = tafel(''), head = el('div', 'kopf'), roll = el('div', 'rolle'); roll.append(el('div', 'lang')); roll.onscroll = () => { n.scroll = roll.scrollTop; drawRows(); };
    for (const [t, s] of [['NAME', 'NAME'], ['GRÖSSE', 'GRÖSSE'], ['GEÄNDERT', 'DATUM']]) { const x = el('button', '', T(t)); x.dataset.s = s; x.onclick = () => { cv.focus(); sort = s; dirNode() === n ? refresh(false) : open(n); }; head.append(x); }
    b.append(head, roll); p.getAnimations().forEach(a => a.cancel()); p.replaceChildren(f); p.hidden = false; leaving = null; sheetOf = n; sheetT = performance.now() + 120;
    anim(p, [{ clipPath: leftward(n) ? 'inset(48% -20px 48% 100%)' : 'inset(48% 100% 48% -20px)' }, { clipPath: 'inset(46% -20px 46% -20px)', offset: .4 }, { clipPath: 'inset(-20px)' }], { duration: 640, delay: 200 });
  }
  p.querySelector('.tab').textContent = T('{0} ORDNER   {1} DATEIEN', dirs, all.length - dirs); for (const x of p.querySelectorAll('.kopf button')) x.classList.toggle('on', x.dataset.s === sort);
  const roll = p.querySelector('.rolle'), h = Math.min(Math.max(1, all.length) * ROW, Math.max(120, vh() - 62 - 58 - 84 - under(n))); roll.style.height = h + 'px'; roll.firstChild.style.height = Math.max(1, all.length) * ROW + 'px';
  p.style.width = listW(n) + 'px';
  if (fresh) roll.scrollTop = n.scroll || 0; drawRows();
}
const sigOf = () => `${sel?.key}|${marked.size}|${[...marked.keys()].pop()}|${sheetOf?.at}`;
function drawRows() {
  const n = sheetOf; if (!n?.rows) return; rowSig = sigOf(); const roll = $('#liste .rolle'), a = Math.max(0, Math.floor(roll.scrollTop / ROW) - 6), z = Math.min(n.rows.length, a + Math.ceil(roll.clientHeight / ROW) + 13), out = [];
  for (let i = a; i < z; i++) {
    const it = n.rows[i], r = el('div', 'zeile' + (it.dir ? ' dir' : '') + (it.hidden ? ' blass' : '') + (sel?.item.path === it.path || marked.has(it.path) ? ' on' : '') + (i === n.at ? ' at' : '')); r.style.top = i * ROW + 'px'; r.dataset.i = i; r.title = it.name;
    r.append(el('b', '', it.name), el('span', '', it.dir ? '' : size(it.size)), el('span', '', when(it.mtime))); out.push(r);
  }
  roll.firstChild.replaceChildren(...(out.length ? out : [el('p', '', T(query ? 'NICHTS GEFUNDEN' : 'LEER'))]));
}
function showRow(n) { const r = $('#liste .rolle'); if (!r || n !== sheetOf) return; const y = n.at * ROW; if (y < r.scrollTop) r.scrollTop = y; else if (y + ROW > r.scrollTop + r.clientHeight) r.scrollTop = y + ROW - r.clientHeight; drawRows(); }
// die liste sitzt dort, wo sonst die äste wären, und wandert mit dem knoten
const beside = (n, z) => 30 * z + 11 + n.tw * 1.36 * z + 24;
const sheetX = (n, sx, z, w) => clamp(leftward(n) ? sx - 30 * z - 30 - w : sx + beside(n, z), 14, Math.max(14, vw() - w - 14));
const under = n => { const w = listW(n), x = sheetX(n, ((n.ax || 0) - cam.tx) * cam.tz + vw() / 2, cam.tz, w); return floor(x, x + w); }; // wie viel unten für scope und abspielgerät frei bleibt
const sheetAt = (n, sx, sy, z) => { const p = $('#liste'), h = p.offsetHeight; return [sheetX(n, sx, z, p.offsetWidth), clamp(sy - h / 2, 62, Math.max(62, vh() - 58 - under(n) - h))]; };
function listLine() {
  const p = $('#liste'), n = sheetOf || leaving; if (!n || p.hidden) return; if (sheetOf && sigOf() !== rowSig) drawRows();
  const [sx, sy] = toScreen(n.x, n.y), snap = v => Math.round(v * dpr) / dpr, [x, y] = sheetAt(n, sx, sy, cam.z).map(snap), at = `translate(${x}px,${y}px)`; if (p.style.transform !== at) p.style.transform = at;
  const l = leftward(n), to = l ? x + p.offsetWidth : x; if (!sheetOf || (l ? to > sx : to < sx)) return; const ey = clamp(sy, y + 26, y + p.offsetHeight - 30), ex = sx + (to - sx) * expo((now - sheetT) / 300);
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, sy + (ey - sy) * (ex - sx) / (to - sx || 1)); g.stroke(); g.restore();
}
{
  const L = $('#liste'), row = e => { const r = e.target.closest?.('.zeile'); return r && sheetOf?.rows[r.dataset.i]; };
  let rowT = 0, rowHeld = false; // finger: langes drücken auf eine zeile wirkt wie der rechtsklick. scrollt die liste, bricht der browser mit pointercancel ab
  L.addEventListener('pointerdown', e => { rowHeld = false; clearTimeout(rowT); const it = touchy(e) && row(e); if (it) rowT = setTimeout(() => { rowHeld = true; navigator.vibrate?.(12); marked.clear(); pickRow(sheetOf, it, true); }, 480); });
  for (const t of ['pointerup', 'pointercancel']) L.addEventListener(t, () => clearTimeout(rowT));
  L.onclick = e => { if (rowHeld) { rowHeld = false; return; } const it = row(e); if (!it) return; cv.focus(); if (e.ctrlKey || (touchy(e) && marked.size)) { sheetOf.at = sheetOf.rows.indexOf(it); return mark({ item: it }); } if (marked.size) { marked.clear(); look(null); } if (e.detail < 2) pickRow(sheetOf, it); };
  L.ondblclick = e => { const it = row(e); if (it && !it.dir && !e.ctrlKey && !touched()) launch(it); };
  L.oncontextmenu = e => { if (touched()) return e.preventDefault(); const it = row(e); if (it) { marked.clear(); pickRow(sheetOf, it, true); } };
  L.onmousedown = e => { if (e.button === 1) e.preventDefault(); };
  L.onauxclick = e => { const it = row(e); if (e.button === 1 && it?.dir) openTab(node('dir', it.path, it.name, sheetOf, { item: it })); };
}
function listKey(e) { // pfeile, enter und leertaste in der liste
  const n = sheetOf, k = e.key, max = n.rows.length - 1, by = { ArrowDown: 1, ArrowUp: -1, PageDown: 12, PageUp: -12, Home: -1e9, End: 1e9 }[k];
  if (by) { e.preventDefault(); n.at = clamp((n.at ?? (by > 0 ? -1 : 0)) + by, 0, Math.max(0, max)); showRow(n); return true; }
  const it = n.rows[clamp(n.at ?? 0, 0, Math.max(0, max))];
  if (k === 'ArrowLeft') { e.preventDefault(); back(); return true; }
  if (k === 'Enter' || k === 'ArrowRight') { e.preventDefault(); if (it && (k === 'Enter' || it.dir)) pickRow(n, it); return true; }
  if (k === ' ') { e.preventDefault(); if (it) mark({ item: it }); return true; }
}

// dasselbe in listen, tafeln, suche und gemerkten ordnern: was mit … endet, läuft beim überfahren durch
const CLIPPED = '.zeile b, .names button, .funde b, .funde small, #shorts .short span, #panel .bars b, #buffer p, #deck .titel, .reiter button'; let runner = null;
addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || calm) return; const host = e.target.closest?.('.zeile, .names button, .funde button, #shorts .short, #panel .bars span, #buffer p, #deck .titel, .reiter button'); if (host === runner?.host) return; if (runner) { for (const a of runner.on) a.cancel(); runner = null; } if (!host) return;
  const on = [host, ...host.querySelectorAll('*')].filter(x => x.matches(CLIPPED)).map(x => [x, x.scrollWidth - x.clientWidth]).filter(([, over]) => over > 1).map(([x, over]) => { const go = Math.max(600, over / PACE * 1000), all = 2 * (REST * 1000 + go), a = REST * 1000 / all, b = go / all, at = (v, offset) => ({ textIndent: v + 'px', textOverflow: 'clip', offset, easing: 'ease-in-out' }); return x.animate([at(0, 0), at(0, a), at(-over - 1, a + b), at(-over - 1, 2 * a + b), at(0, 1)], { duration: all, iterations: Infinity }); });
  runner = { host, on };
}, true);

// ---------- einstellungen ----------
const night = matchMedia('(prefers-color-scheme: dark)');
function paint() {
  const dark = prefs.theme === 'DUNKEL' || (prefs.theme === 'WIE WINDOWS' && night.matches); document.documentElement.classList.toggle('nacht', dark); document.documentElement.classList.toggle('farb', !!prefs.tint);
  ({ INK, PAPER, LINE, MAIN, RAY, HALO, FACE, RIM, BLANK, BACK, HAZE, GHOST, DEEP, TAG } = dark ? DUNKEL : HELL); DISC = shade(); frameLines(); document.querySelector('.player')?.ink?.(); api.night(dark).catch(() => {});
}
night.onchange = paint;
// sprache setzen. beim wechsel bekommen alle geflechte neue schilder und neuen platzbedarf
const fixed = [...document.querySelectorAll('[title],[aria-label],[placeholder]')].map(e => [e, ['title', 'aria-label', 'placeholder'].filter(a => e.hasAttribute(a)).map(a => [a, e.getAttribute(a)])]);
function speak(again) {
  tongue(prefs.lang); collate = new Intl.Collator(LOC, { numeric: true, sensitivity: 'base' }); for (const [e, l] of fixed) for (const [a, s] of l) e.setAttribute(a, T(s)); $('#gauge button').textContent = T('ABBRECHEN'); api.tongue(LANG).catch(() => {});
  if (!again) return; marked.clear(); look(null); cur().keep = null; sheetOf = null;
  for (const p of tabs.flatMap(t => [t === tab ? path : t.path, ...(t.other ? [t.other.path] : [])])) { for (const n of [p[0], ...p.flatMap(n => n.kids)]) dress(n); for (const n of p) if (n.kids.length) spread(n); }
  const c = cur(); if (dirNode()) refresh(false); else if (c.type === 'group') { setKids(c, shape(c, c.items), true); stretch(); aim(); hud(); } else { stretch(); aim(); hud(); }
}
// farbfilter: gilt nur für die anzeige. große bilder und videos färbt die grafikkarte, vorschaubilder werden einmal eingefärbt
function tint(on) { prefs.tint = on; document.documentElement.classList.toggle('farb', on); for (const b of document.querySelectorAll('.farbe')) b.setAttribute('aria-pressed', on); api.settings({ tint: on }).catch(x => note(x.message)); }
function dye() { const b = el('button', 'farbe'); b.append(icon('M6 0A6 6 0 0 1 6 12A6 6 0 0 1 6 0ZM6 1.6A4.4 4.4 0 0 0 6 10.4Z')); b.title = T('Farbfilter'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', !!prefs.tint); b.onclick = () => tint(!prefs.tint); return b; }
const dyed = im => im.teal ||= stamp(im.naturalWidth, im.naturalHeight, q => { q.filter = 'url(#ton)'; q.drawImage(im, 0, 0); });
function setup() {
  if (closeAsk || pile) return; const keep = p => { Object.assign(prefs, p); api.settings(p).catch(x => note(x.message)); };
  ask('EINSTELLUNGEN', box => {
    const b = el('div', 'wahlen'); box.append(b);
    const row = (t, sub, names, on, act) => { const r = el('div', 'wahl'), l = el('div'), s = el('div', 'acts'); l.append(el('h3', '', T(t)), el('p', '', T(sub)));
      for (const v of names) { const x = el('button', '', T(v)); x.dataset.v = v; x.setAttribute('aria-pressed', v === on()); x.onclick = () => { act(v); for (const y of s.children) y.setAttribute('aria-pressed', y.dataset.v === on()); }; s.append(x); } r.append(l, s); b.append(r); };
    row('ANSICHT', 'Farben der Oberfläche', ['HELL', 'DUNKEL', 'WIE WINDOWS'], () => prefs.theme, v => { keep({ theme: v }); paint(); });
    row('TONBILD', 'Beim Abspielen von Ton und Video', ['RAHMEN', 'SCOPE', 'BEIDES', 'AUS'], () => prefs.tone, v => { keep({ tone: v }); if (sel) settle(); });
    row('BEDIENTÖNE', 'Leise Signale beim Öffnen, Wechseln und Überfahren', ['AUS', 'LEISE', 'NORMAL'], () => prefs.sfx, v => { keep({ sfx: v }); chime('open'); });
    row('DOPPELKLICK', 'Auf Lieder und Videos: hier abspielen oder mit dem Windows-Programm öffnen', ['ABSPIELEN', 'ÖFFNEN'], () => prefs.dbl, v => keep({ dbl: v }));
    if (layered()) row('MAUSRAD', 'Automatisch: das Rad zoomt, ein Touchpad verschiebt', ['AUTOMATISCH', 'ZOOMEN'], () => prefs.wheel, v => keep({ wheel: v }));
    row('FARBFILTER', 'Fotos und Videos mit leichtem Türkisstich, die Dateien bleiben, wie sie sind', ['AUS', 'AN'], () => prefs.tint ? 'AN' : 'AUS', v => tint(v === 'AN'));
    row('GLITCH', 'Kurze Bildstörung ab und zu und beim Öffnen großer Ordner', ['AUS', 'AN'], () => prefs.glitch ? 'AN' : 'AUS', v => { keep({ glitch: v === 'AN' }); shock(); });
    row('SPRACHE', 'Language, 言語', ['WIE WINDOWS', 'DEUTSCH', 'ENGLISH', '日本語'], () => prefs.lang, v => { keep({ lang: v }); speak(true); closeAsk(null); setup(); });
    row('VERSTECKTE ORDNER UND DATEIEN', 'Erscheinen blass zwischen den anderen', ['AUS', 'AN'], () => prefs.hidden ? 'AN' : 'AUS', v => { if (prefs.hidden === (v === 'AN')) return; keep({ hidden: v === 'AN' }); for (const p of path) for (const k of p.kids) k.peek = k.sprigs = null; if (dirNode()) refresh(false); });
    if (layered()) row('EBENENWECHSEL', 'Direkt eintauchen oder beide Ebenen im Stapel zeigen', ['DIREKT', 'STAPEL'], () => prefs.hop, v => keep({ hop: v }));
    if (layered()) row('EBENE IM HINTERGRUND', 'Die andere Ebene schimmert hinter den Ästen durch', ['GROSS', 'KLEIN', 'AUS'], () => prefs.far, v => { keep({ far: v }); far.at = 0; far.fresh = true; far.born = performance.now(); });
    if (layered()) row('DATENSTROM', 'Systemwerte und Ereignisse laufen im Hintergrund mit', ['AUS', 'AN'], () => prefs.flow ? 'AN' : 'AUS', v => { keep({ flow: v === 'AN' }); flow.wait = []; });
  }, [['FERTIG']], true);
  $('#ask .body > .acts').append(coffee());
}
function coffee() { // becher: beim überfahren klappt der deckel auf und es dampft
  const b = el('button', 'kofi'), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 30 40'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path class="dampf" pathLength="1" d="M10 15q-3-3 0-6t0-6"/><path class="dampf" pathLength="1" d="M15 14q-3-3 0-6.500t0-6.500"/><path class="dampf" pathLength="1" d="M20 15q-3-3 0-6t0-6"/><path class="becher" d="M6 18H24L22 39H8Z"/><path class="band" d="M6.860 24H23.140L22.380 32H7.620Z"/><path class="deckel" d="M7.500 12.500H22.500L23.300 15H25.500V18H4.500V15H6.700Z"/>';
  b.append(s, el('span', '', T('KAFFEE SPENDIEREN'))); b.title = 'ko-fi.com/clashie'; b.onclick = () => api.kofi().catch(x => note(x.message)); return b;
}

// ---------- video und ton ----------
let loud = 1;
const clock = t => { t = Math.floor(t || 0); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; };
const ICON = { play: 'M1 0L11 6L1 12Z', stop: 'M1 0H4.5V12H1ZM7.5 0H11V12H7.5Z', loud: 'M0 4H3L7 0V12L3 8H0ZM9 3L10.4 2Q13 6 10.4 10L9 9Q10.8 6 9 3Z', mute: 'M0 4H3L7 0V12L3 8H0Z', full: 'M0 0H5V2H2V5H0ZM7 0H12V5H10V2H7ZM0 7H2V10H5V12H0ZM10 7H12V12H7V10H10Z' };
const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 12 12'); s.innerHTML = `<path d="${d}"/>`; return s; };
function track(cls, label, set, step) { // regler als ast: linie, knoten, leuchtender stand
  const t = el('div', 'track ' + cls), hint = el('em'); t.append(el('i'), el('b'), hint); t.tabIndex = 0; t.setAttribute('role', 'slider'); t.setAttribute('aria-label', T(label)); let on = false;
  const at = e => { const r = t.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  t.onpointerdown = e => { if (e.button) return; on = true; t.setPointerCapture(e.pointerId); set(at(e)); }; t.onpointerup = t.onpointercancel = () => (on = false);
  t.onpointermove = e => { const v = at(e); if (on) set(v); hint.style.left = v * 100 + '%'; hint.textContent = t.tell?.(v) || ''; };
  t.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); step(d); } };
  t.show = (v, text) => { t.style.setProperty('--v', v); t.setAttribute('aria-valuenow', Math.round(v * 100)); t.setAttribute('aria-valuemin', 0); t.setAttribute('aria-valuemax', 100); if (text) t.setAttribute('aria-valuetext', text); }; return t;
}
// tonbild: RAHMEN lässt balken aus dem rand der tafel wachsen (tief unten, hoch oben), SCOPE zeigt unten in der mitte die schwingung selbst
const spek = { ctx: null, an: null, m: null, v: [], line: null, past: [], env: 0, at: 0, last: 0, on: false }, SPEKH = 118, SPIKE = 34;
const spekW = () => Math.round(Math.min(620, vw() * .26 - 14)), asFrame = () => prefs.tone === 'RAHMEN' || prefs.tone === 'BEIDES', asScope = () => prefs.tone === 'SCOPE' || prefs.tone === 'BEIDES';
function listen(m) { // hängt sich an den ton. klappt das nicht, spielt er einfach ohne bild
  if (spek.m && spek.m !== m) spek.m.pause(); if (deck && deck.box.m !== m) closeDeck(); // immer nur eines auf einmal
  try {
    if (!spek.ctx) { const c = spek.ctx = new AudioContext(); spek.data = new Float32Array(2048); spek.time = new Float32Array(4096); c.destination.channelCount = c.destination.maxChannelCount || 2; }
    if (!m.tap) { m.tap = spek.ctx.createMediaElementSource(m); m.tap.connect(spek.ctx.destination); const a = m.ear = spek.ctx.createAnalyser(); a.fftSize = 4096; a.smoothingTimeConstant = .55; m.tap.connect(a); } // je datei eine eigene analyse, sonst blitzt der rest der vorigen auf
    spek.an = m.ear; spek.ctx.resume(); spek.m = m; if (!spek.on) { spek.on = true; spek.last = performance.now(); requestAnimationFrame(spectrum); showList(); }
  } catch (x) { console.warn(x); }
}
const sounds = () => { const m = spek.m; return m && !m.paused && !m.muted && m.volume > 0; };
function heard(n) { // pegel je balken, gleichmäßig über die oktaven verteilt, unabhängig vom lautstärkeregler
  const { an, data, m, ctx } = spek, out = new Array(n).fill(0); if (!sounds()) return out;
  an.getFloatFrequencyData(data); const bin = ctx.sampleRate / an.fftSize, lift = -20 * Math.log10(m.volume), f = i => 45 * (15000 / 45) ** (i / n);
  for (let i = 0; i < n; i++) {
    const a = f(i) / bin, b = f(i + 1) / bin; let db;
    if (b - a < 1) { const c = (a + b) / 2, j = Math.floor(c); db = data[j] + (data[j + 1] - data[j]) * (c - j); } else { db = -200; for (let j = Math.ceil(a); j <= b; j++) db = Math.max(db, data[j]); }
    if (db > -160) out[i] = clamp((db + lift + 2.6 * Math.log2(f(i) / 1000) + 76) / 56, 0, 1) ** 1.25;
  }
  return out;
}
function sheet2d(c, w, h) { const d = devicePixelRatio || 1, W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c.style.width = w + 'px'; c.style.height = h + 'px'; } const q = c.getContext('2d'); q.setTransform(d, 0, 0, d, 0, 0); q.globalAlpha = 1; q.clearRect(0, 0, w, h); return q; }
function spectrum(now) {
  const n = 48, dt = Math.min(.05, (now - spek.last) / 1000), v = spek.v, live = sounds(); spek.last = now; if (v.length !== n) spek.v = v.concat(new Array(n).fill(0)).slice(0, n);
  const to = heard(n), b = spek.v; let top = 0; for (let i = 0; i < n; i++) { b[i] += (to[i] - b[i]) * (1 - Math.exp(-dt * (to[i] > b[i] ? 28 : 7))); top = Math.max(top, b[i]); }
  spek.env += ((live ? 1 : 0) - spek.env) * (1 - Math.exp(-dt * 9));
  if (top < .004 && !live && spek.env < .01) { spek.on = false; spek.env = 0; spek.line = null; spek.past = []; b.fill(0); $('#spek').hidden = true; spek.hold = null; document.querySelector('.strahl')?.remove(); showList(); if (!spek.m || spek.m.paused) spek.ctx.suspend(); return; }
  drawRays(b, asFrame() && top > .004, dt); drawScope(now, live, asScope() && top > .004); requestAnimationFrame(spectrum);
}
function drawRays(v, on, dt) { // balken an einer ecke: vom reiter die obere kante entlang und rechts hinunter. darüber schweben die letzten spitzen
  const p = spek.m?.closest('#panel, #deck'); let c = p?.querySelector('.strahl'); for (const o of document.querySelectorAll('.strahl')) if (o !== c || !on) o.remove(); if (!on || !p || p.hidden) return; if (!c) { c = el('canvas', 'strahl'); c.setAttribute('aria-hidden', 'true'); p.append(c); }
  const hold = spek.hold ??= []; for (let i = 0; i < v.length; i++) hold[i] = Math.max(v[i], (hold[i] || 0) - dt * .42);
  const w = p.offsetWidth, h = p.offsetHeight, M = SPIKE + 8, len = p.id === 'deck' ? SPIKE * .7 : SPIKE, t = p.querySelector('.tab').offsetWidth, q = sheet2d(c, w + M, h + M), pts = [[t + 2, 17], [w - 20, 17], [w, 41], [w, h - 22]];
  q.translate(0, M); q.strokeStyle = INK; q.lineWidth = 4; const legs = pts.slice(1).map((b, i) => [pts[i], b, Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1])]), all = legs.reduce((a, l) => a + l[2], 0); let past = 0, k = 0;
  const main = new Path2D(), tips = new Path2D();
  for (const [a, b, l] of legs) {
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, n = Math.max(1, Math.floor(l / 8));
    for (let i = 0; i < n; i++, k++) {
      const s = (i + .5) * l / n, f = (past + s) / all * (v.length - 1), j = Math.floor(f), mix = o => o[j] + ((o[j + 1] ?? o[j]) - o[j]) * (f - j), e = mix(v), u = mix(hold), x = a[0] + ux * s, y = a[1] + uy * s, dot = (o, r, d) => { o.moveTo(x + uy * r, y - ux * r); o.lineTo(x + uy * (r + d), y - ux * (r + d)); };
      if (e > .025) dot(main, 0, 1 + e * len); if (u > .08 && u - e > .05) dot(tips, 3 + u * len, 2.5);
    }
    past += l;
  }
  q.stroke(main); q.globalAlpha = .55; q.stroke(tips);
}
function drawScope(now, live, on) {
  const c = $('#spek'); c.hidden = !on; if (!on) return; const W = spekW(), n = Math.round(W / 2), mid = SPEKH / 2, q = sheet2d(c, W + 24, SPEKH);
  if (live) { // beginnt immer an einem steigenden nulldurchgang, damit das bild steht
    const t = spek.time, span = 1900; spek.an.getFloatTimeDomainData(t); let at = 0, best = 0; for (let i = 8; i < 4096 - span - 8; i++) if (t[i] <= 0 && t[i + 1] > 0) { const k = t[i + 8] - t[i - 8]; if (k > best) { best = k; at = i; } }
    const l = spek.line = new Float32Array(n + 1), k = 1.7 / spek.m.volume; for (let i = 0; i <= n; i++) { const f = at + i / n * span, j = Math.floor(f); l[i] = Math.tanh((t[j] + (t[j + 1] - t[j]) * (f - j)) * k) * Math.sin(Math.PI * i / n) ** .6; }
    if (now - spek.at > 55) { spek.at = now; if (!calm) { spek.past.unshift(l); spek.past.length = Math.min(5, spek.past.length); } }
  }
  if (!spek.line) return; const draw = (l, k) => { q.beginPath(); for (let i = 0; i < l.length; i++) q.lineTo(12 + i / (l.length - 1) * W, mid - l[i] * k * (mid - 16)); q.stroke(); };
  q.lineJoin = q.lineCap = 'round'; q.strokeStyle = q.fillStyle = CY; q.lineWidth = 1;
  for (let i = spek.past.length - 1; i > 0; i--) { q.globalAlpha = spek.env * .32 * (1 - i / 5); draw(spek.past[i], spek.env * (1 + i * .05)); }
  q.globalAlpha = spek.env; q.shadowColor = CY; q.shadowBlur = 11 * (devicePixelRatio || 1); q.lineWidth = 2; draw(spek.line, spek.env); q.shadowBlur = 0; q.beginPath(); q.arc(12, mid, 3, 0, 7); q.arc(12 + W, mid, 3, 0, 7); q.fill();
}

// wellenform statt schiebebalken. kleine dateien werden ganz gelesen, bei großen zeichnet sich die form beim abspielen auf
const COLS = 1200, forms = new Map();
async function formOf(it, signal) {
  const key = it.path + '|' + it.mtime; if (forms.has(key)) return forms.get(key);
  const buf = await (await fetch(dm('file', it), { signal })).arrayBuffer(); if (signal.aborted) return null; const a = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(buf), out = { peak: new Float32Array(COLS), rms: new Float32Array(COLS) };
  for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c), s = d.length / COLS; for (let i = 0; i < COLS; i++) { let p = 0, r = 0; const x = Math.floor(i * s), y = Math.max(x + 1, Math.floor((i + 1) * s)); for (let j = x; j < y; j++) { const e = Math.abs(d[j] || 0); if (e > p) p = e; r += e * e; } out.peak[i] = Math.max(out.peak[i], p); out.rms[i] = Math.max(out.rms[i], Math.sqrt(r / (y - x))); } }
  forms.set(key, out); if (forms.size > 60) forms.delete(forms.keys().next().value); return out;
}
function drawWave(c, form, v, len, grow) {
  const w = c.parentNode.clientWidth, h = 46; if (!w) return; const q = sheet2d(c, w, h), mid = 21, n = Math.floor(w / 3), top = Math.max(.02, form ? form.peak.reduce((a, b) => Math.max(a, b), 0) : 0), done = new Path2D(), rest = new Path2D(), core = new Path2D();
  for (let i = 0; i < n; i++) {
    let p = 0, r = 0; if (form) for (let j = Math.floor(i / n * COLS); j < (i + 1) / n * COLS; j++) { p = Math.max(p, form.peak[j]); r = Math.max(r, form.rms[j]); }
    const a = Math.max(.5, p / top * 18 * grow), b = r / top * 18 * grow, x = i * 3 + .5; ((i + .5) / n <= v ? done : rest).rect(x, mid - a, 2, a * 2); if ((i + .5) / n > v && b > .5) core.rect(x, mid - b, 2, b * 2);
  }
  q.fillStyle = INK; q.globalAlpha = .34; q.fill(rest); q.globalAlpha = .5; q.fill(core); q.globalAlpha = 1; q.fillStyle = CY; q.shadowColor = CY; q.shadowBlur = 6 * (devicePixelRatio || 1); q.fill(done); q.shadowBlur = 0;
  if (len > 1) { const step = [1, 5, 10, 30, 60, 300, 600, 1800, 3600].find(s => len / s <= 12) || 7200; q.fillStyle = INK; q.globalAlpha = .5; for (let t = 0; t <= len; t += step) q.fillRect(Math.min(w - 1, t / len * w), 42, 1, 4); }
}

// film und bild wachsen aus der tafel heraus auf den ganzen schirm und schrumpfen auf demselben weg zurück. sie liegen dabei auf einer eigenen bühne:
// erst wird es ringsum schwarz, dann wechselt das fenster ungesehen seine größe, dann wächst das bild in einem zug. gerechnet wird in schirmkoordinaten, damit der wechsel nichts verspringen lässt
let stage = null;
function wholeScreen(box, m, dims, { first, veil, begin, before, grow, after }) {
  const zoom = () => outerWidth / innerWidth, raf = () => new Promise(requestAnimationFrame), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
  const inner = (x, y, W, H) => { const [mw, mh] = dims(), k = Math.min(W / mw, H / mh), w = mw * k; return { x: x + (W - w) / 2, y: y + (H - mh * k) / 2, w }; }, fit = () => inner(0, 0, innerWidth, innerHeight);
  const of = e => { const r = e.getBoundingClientRect(); return inner(r.left, r.top, r.width, r.height); }, onScreen = r => { const z = zoom(); return { x: screenX + r.x * z, y: screenY + r.y * z, w: r.w * z }; };
  const place = r => { const z = zoom(), f = fit(), k = r.w / z / f.w, at = `${(r.x - screenX) / z - f.x * k}px ${(r.y - screenY) / z - f.y * k}px`; for (const e of [m, veil]) if (e) { e.style.translate = at; e.style.scale = k; } };
  const inside = r => { const z = zoom(), [mw, mh] = dims(), h = r.w * mh / mw; return { w: r.w, x: clamp(r.x, screenX, Math.max(screenX, screenX + innerWidth * z - r.w)), y: clamp(r.y, screenY, Math.max(screenY, screenY + innerHeight * z - h)) }; }; // ragt das fenster über den schirm hinaus, bleibt das bild trotzdem sichtbar
  const steady = async ok => { const t = performance.now(); for (let same = 0, was = 0; same < 2 && performance.now() - t < 900;) { await raf(); const v = innerWidth * 1e4 + innerHeight; same = v === was && ok() ? same + 1 : 0; was = v; } }; // bis das fenster steht
  const follow = s => { // läuft in jedem bild und hält die lage, auch wenn sich das fenster darunter ändert
    if (stage !== s || !s.to) return; const k = clamp((performance.now() - s.t0) / s.ms, 0, 1), e = ease(k), b = s.to(); s.now = { x: s.from.x + (b.x - s.from.x) * e, y: s.from.y + (b.y - s.from.y) * e, w: s.from.w + (b.w - s.from.w) * e }; place(s.now); if (k === 1) s.there?.(); requestAnimationFrame(() => follow(s));
  };
  const go = (s, to, ms) => new Promise(res => { Object.assign(s, { from: s.now, to, ms: calm ? 1 : ms, t0: performance.now(), there: res }); });
  const fade = (a, b, ms) => anim(box, [{ backgroundColor: a }, { backgroundColor: b }], { duration: ms, fill: 'both', easing: 'linear' });
  const home = s => { // zurück an den platz in der tafel
    for (const e of [m, veil]) if (e) e.style.translate = e.style.scale = ''; box.getAnimations().forEach(a => a.cancel()); box.classList.remove('voll', 'geht', 'idle'); stage = null; if (api.android) api.full(false).catch(() => {}); // android: das vollbild der webview hängt, die app blendet dafür die leisten aus
    if (s.hold.isConnected) s.hold.replaceWith(box); else { box.remove(); box.end?.(); hush(box.m); } if ('next' in s) look(s.next); cv.focus();
  };
  async function enter() {
    if (stage || !dims()[0]) return; const s = stage = { box, leave, moving: true, hold: el('div', box.classList.contains('player') ? 'platz player' : 'platz'), size: [outerWidth, outerHeight] };
    try {
      begin?.(); await before?.(); if (!box.isConnected) { stage = null; return; }
      chime('grow'); s.start = s.now = onScreen(of(m)); s.hold.style.width = box.offsetWidth + 'px'; s.hold.style.height = box.offsetHeight + 'px'; box.replaceWith(s.hold); box.classList.add('voll', 'geht'); document.body.append(box); // in einem zug, sonst setzt der ton aus
      go(s, () => s.start, 1); follow(s); first.focus(); await fade('rgba(0,0,0,0)', '#000', 190).finished; s.dark = true; s.cam = { ...cam };
      await api.fullsoon(); if (api.android) await api.full(true); else { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['Escape']).catch(() => {}); } // esc soll erst den rückweg zeigen. android: keyboard.lock kehrt in der webview nie zurück
      await steady(() => innerHeight * zoom() > screen.height * .97); s.now = inside(s.now); grow?.(); await go(s, () => onScreen(fit()), 620); s.to = null; for (const e of [m, veil]) if (e) e.style.translate = e.style.scale = ''; box.classList.remove('geht'); s.moving = false; after();
    } catch (x) { s.to = null; if (stage === s) home(s); note(x.message); }
  }
  async function leave() {
    const s = stage; if (!s || s.moving) return; s.moving = true; chime('sink'); box.classList.add('geht'); await before?.(); s.now = onScreen(fit()); const back = go(s, () => inside(s.start), 460); follow(s); await back;
    if (api.android) await api.full(false).catch(() => {}); else if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); await steady(() => Math.abs(outerWidth - s.size[0]) < 3 && Math.abs(outerHeight - s.size[1]) < 3);
    Object.assign(cam, s.cam); s.dark = false; await raf(); await raf(); const f = fade('#000', 'rgba(0,0,0,0)', 240); if (s.hold.isConnected) go(s, () => onScreen(of(s.hold)), 200); await f.finished; s.to = null; home(s);
  }
  return () => stage ? leave() : enter();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) stage?.leave(); });
// bild in der tafel: das mausrad vergrößert auf den zeiger zu. erst grobe blöcke, dann fährt eine abtastzeile durch, zeichnet die kanten nach und lässt das scharfe bild zurück
function picture(it, ratio, doc) { // doc: eine akte mit mehreren seiten statt eines bildes
  const box = el('div', 'bild'), m = el('img'), lay = el('canvas'), tag = el('div', 'lupe'), fact = el('span'), go = el('button'), rough = document.createElement('canvas'), blocks = document.createElement('canvas'), web = !doc && WEBPIC.test(ext(it)) && it.size < 8e7;
  const v = { z: 1, x: 0, y: 0 }, to = { z: 1, x: 0, y: 0 }; let raf = 0, last = 0, fx = null, run = 0, timer = 0, full = null, drag = null, idle = 0;
  const frame = () => { const W = box.clientWidth, H = box.clientHeight, k = Math.min(W / m.naturalWidth, H / m.naturalHeight) || 1, w = m.naturalWidth * k, h = m.naturalHeight * k; return { W, H, w, h, x: (W - w) / 2, y: (H - h) / 2 }; };
  const hold = p => { const f = frame(); p.x = f.w * p.z > f.W ? clamp(p.x, f.W - (f.x + f.w) * p.z, -f.x * p.z) : f.W / 2 * (1 - p.z); p.y = f.h * p.z > f.H ? clamp(p.y, f.H - (f.y + f.h) * p.z, -f.y * p.z) : f.H / 2 * (1 - p.z); }; // kein leerer rand, solange das bild größer ist als sein rahmen
  const most = () => doc ? clamp(4000 / frame().w, 4, 16) : clamp((web ? m.naturalWidth : 2560) / frame().w * 4, 6, 40);
  const mosaic = (q, cell, f, from, high) => { // das bild in groben blöcken
    const w = Math.ceil(f.W / cell), h = Math.ceil(f.H / cell), b = blocks.getContext('2d'); if (blocks.width < w || blocks.height < h) { blocks.width = w; blocks.height = h; } b.clearRect(0, 0, blocks.width, blocks.height); b.imageSmoothingQuality = 'medium';
    b.drawImage(rough, (v.x + f.x * v.z) / cell, (v.y + f.y * v.z) / cell, f.w * v.z / cell, f.h * v.z / cell); q.save(); q.beginPath(); q.rect(0, from, f.W, high); q.clip(); q.imageSmoothingEnabled = false; q.drawImage(blocks, 0, 0, w, h, 0, 0, w * cell, h * cell); q.restore();
  };
  const edges = () => { // kanten des sichtbaren ausschnitts, türkis auf durchsichtig
    const f = frame(), s = Math.min(1, 1700 / f.W), w = Math.max(3, Math.round(f.W * s)), h = Math.max(3, Math.round(f.H * s)), c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d', { willReadFrequently: true });
    q.drawImage(m, (v.x + f.x * v.z) * s, (v.y + f.y * v.z) * s, f.w * v.z * s, f.h * v.z * s); const d = q.getImageData(0, 0, w, h), p = d.data, l = new Float32Array(w * h); for (let i = 0; i < l.length; i++) l[i] = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) * p[i * 4 + 3] / 255;
    const g = new Float32Array(w * h); let sum = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = l[i - w - 1], b = l[i - w + 1], e = l[i + w - 1], r = l[i + w + 1]; sum += g[i] = Math.hypot(b + 2 * l[i + 1] + r - a - 2 * l[i - 1] - e, e + 2 * l[i + w] + r - a - 2 * l[i - w] - b); }
    const low = Math.max(14, sum / g.length * 1.5); for (let i = 0; i < g.length; i++) { p[i * 4] = 76; p[i * 4 + 1] = 231; p[i * 4 + 2] = 243; p[i * 4 + 3] = clamp((g[i] - low) / low * 200, 0, 255); } q.putImageData(d, 0, 0); return c; // schwelle nach dem bild selbst, damit auch flaue bilder linien zeigen
  };
  const paint = now => {
    raf = 0; if (!box.isConnected) return; const e = calm ? 1 : 1 - Math.exp(-Math.min(.05, (now - last) / 1000) * 17); last = now; let busy = false;
    for (const k of ['z', 'x', 'y']) { v[k] += (to[k] - v[k]) * e; if (Math.abs(to[k] - v[k]) < (k === 'z' ? .001 * to.z : .1)) v[k] = to[k]; else busy = true; }
    m.style.transform = v.z === 1 && !v.x && !v.y ? '' : `translate(${v.x}px,${v.y}px) scale(${v.z})`; box.classList.toggle('nah', to.z > 1); fact.textContent = '×' + v.z.toLocaleString(LOC, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    lay.hidden = !fx; if (fx) {
      const f = frame(), q = sheet2d(lay, f.W, f.H), cell = clamp(f.W / 38, 9, 26); busy = true;
      if (!fx.edge) { q.globalAlpha = clamp((now - fx.t0) / (fx.ramp || 110), 0, 1); mosaic(q, cell, f, 0, f.H); q.globalAlpha = 1; }
      else {
        const k = (now - fx.t0) / fx.len, band = f.H * .2, tail = f.H * .34, y = k * (f.H + tail); if (k >= 1) { fx = null; lay.hidden = true; } else {
          mosaic(q, cell / 3, f, y, band * .5); mosaic(q, cell / 1.7, f, y + band * .5, band * .5); mosaic(q, cell, f, y + band, f.H);
          const n = 18, t = tail / n, sy = fx.edge.height / f.H; for (let i = 0; i < n; i++) { const a = Math.max(0, y - (i + 1) * t), b = Math.min(f.H, y - i * t); if (b <= a) continue; q.globalAlpha = 1 - i / n; q.drawImage(fx.edge, 0, a * sy, fx.edge.width, (b - a) * sy, 0, a, f.W, b - a); }
          q.globalAlpha = 1; if (y < f.H) { const g = q.createLinearGradient(0, y - 26, 0, y); g.addColorStop(0, 'rgba(76,231,243,0)'); g.addColorStop(1, 'rgba(76,231,243,.42)'); q.fillStyle = g; q.fillRect(0, y - 26, f.W, 26); q.fillStyle = CY; q.shadowColor = CY; q.shadowBlur = 14; q.fillRect(0, y - 1, f.W, 2); q.shadowBlur = 0; }
        }
      }
    }
    box.classList.toggle('jagt', !!fx); if (busy) kick();
  };
  const kick = () => { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 7; raf = requestAnimationFrame(paint); } };
  let whole = null; let page = 0, pages = 1, wish = 0; const fetchAll = () => whole ??= (async () => { if (doc) return doc.image(page, 3400); const n = new Image(); n.crossOrigin = 'anonymous'; n.src = web ? dm('file', it) : dm('thumb', it, 2560); await n.decode(); return n; })().catch(() => null);
  const sharp = () => full ??= (async () => { const id = wish, n = await fetchAll(); if (!n || id !== wish) return; if (!box.isConnected) return; m.onload = m.onerror = null; m.src = n.src; await m.decode(); box.dataset.scharf = 1; })().catch(() => {}); // das ganze bild erst, wenn jemand genauer hinsieht
  const still = () => { cut('scan'); run++; clearTimeout(timer); fx = null; };
  const enhance = async () => { const id = ++run; if (!calm && !fx) fx = { t0: performance.now() }; kick(); await sharp(); if (id !== run || !box.isConnected || !m.naturalWidth) return; Object.assign(v, to); if (!calm) try { fx = { edge: edges(), t0: performance.now(), len: stage ? 1150 : 850 }; chime('scan', fx.len); } catch { fx = null; } kick(); };
  const zoomTo = (z, px, py) => { if (!m.naturalWidth || !rough.width || stage?.moving) return; z = clamp(z, 1, most()); if (z < 1.02) z = 1; if (z === to.z) return; const closer = z > to.z, k = z / to.z; to.x = px - (px - to.x) * k; to.y = py - (py - to.y) * k; to.z = z; hold(to); still(); notch(); if (closer) { if (!calm) fx = { t0: performance.now() - (lay.hidden ? 0 : 200) }; sharp(); timer = setTimeout(enhance, 190); } kick(); };
  const flat = async () => { still(); const far = to.z > 1; Object.assign(to, { z: 1, x: 0, y: 0 }); kick(); if (far) await wait(300); Object.assign(v, to); m.style.transform = ''; lay.hidden = true; };
  const wake = () => { box.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => box.classList.add('idle'), 2200); };
  const grow = wholeScreen(box, m, () => [m.naturalWidth, m.naturalHeight], { first: box, veil: lay, begin: fetchAll, before: flat, grow: () => { if (!calm && rough.width) { fx = { t0: performance.now(), ramp: 380 }; kick(); } }, after: () => { wake(); enhance(); } }); // schon beim wachsen zerfällt das bild in blöcke, die abtastzeile holt es zurück
  box.addEventListener('wheel', e => { e.preventDefault(); wake(); if (fromPad(e)) { if (to.z === 1) return; still(); to.x -= e.deltaX; to.y -= e.deltaY; hold(to); Object.assign(v, to); kick(); return; }
    const r = box.getBoundingClientRect(); zoomTo(to.z * Math.exp(-clamp(e.deltaY * outerWidth / innerWidth, -600, 600) * (e.ctrlKey ? .012 : .003)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  box.addEventListener('zoomkey', e => { wake(); const r = box.getBoundingClientRect(), { f, x, y } = e.detail; zoomTo(to.z * f, x - r.left, y - r.top); });
  box.onpointerdown = e => { if (e.button || to.z === 1 || e.target.closest('button')) return; drag = [e.clientX - to.x, e.clientY - to.y]; box.setPointerCapture(e.pointerId); box.classList.add('zieht'); };
  box.onpointermove = e => { wake(); if (!drag) return; still(); to.x = e.clientX - drag[0]; to.y = e.clientY - drag[1]; hold(to); Object.assign(v, to); kick(); }; box.onpointerup = box.onpointercancel = () => { drag = null; box.classList.remove('zieht'); };
  box.ondblclick = e => { if (!e.target.closest('button') && !touched()) grow(); };
  // finger: zwei finger zoomen das bild, einer verschiebt es (wie die maus), zweimal tippen füllt den schirm
  const tips = new Map(), tip = e => { const r = box.getBoundingClientRect(); tips.set(e.pointerId, [e.clientX - r.left, e.clientY - r.top]); }; let squeeze = null, pinched = false, tapAt = 0;
  box.addEventListener('pointerdown', e => { if (!touchy(e) || e.target.closest('button')) return; tip(e); if (tips.size === 1) pinched = false; if (tips.size !== 2) return; pinched = true; const [a, b] = [...tips.values()]; squeeze = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: to.z }; drag = null; box.classList.remove('zieht'); });
  box.addEventListener('pointermove', e => { if (!tips.has(e.pointerId)) return; tip(e); if (!squeeze || tips.size < 2) return; const [a, b] = [...tips.values()]; wake(); zoomTo(squeeze.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / squeeze.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); });
  box.addEventListener('pointercancel', e => { tips.delete(e.pointerId); if (tips.size < 2) squeeze = null; });
  box.addEventListener('pointerup', e => { const many = pinched; tips.delete(e.pointerId); if (tips.size < 2) squeeze = null; if (!touchy(e) || many || e.target.closest('button')) return; const t = performance.now(); if (t - tapAt < 320) { tapAt = 0; grow(); } else tapAt = t; });
  box.onkeydown = e => { const s = doc && ({ PageDown: 1, PageUp: -1 }[e.key] || (stage?.box === box && { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key])); if (s) { e.preventDefault(); e.stopPropagation(); wake(); return box.turn(s); } const d = { '+': 1.35, '-': 1 / 1.35, '0': 0 }[e.key]; if (d === undefined || e.ctrlKey) return; e.preventDefault(); e.stopPropagation(); wake(); zoomTo(d ? to.z * d : 1, box.clientWidth / 2, box.clientHeight / 2); };
  new ResizeObserver(() => { if (to.z > 1 && box.isConnected) { hold(to); Object.assign(v, to); kick(); } }).observe(box);
  const base = () => { rough.width = Math.min(1024, m.naturalWidth); rough.height = Math.max(1, Math.round(rough.width * m.naturalHeight / m.naturalWidth)); rough.getContext('2d').drawImage(m, 0, 0, rough.width, rough.height); const r = m.naturalWidth / m.naturalHeight; if (Math.abs(r / ratio - 1) > .03) { box.style.aspectRatio = ratio = r; if (!stage) settle(); } anim(m, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 600 }); };
  function paged() { // blättern: jede seite kommt erst klein, ganz scharf wird sie beim heranholen oder auf dem vollen schirm
    const bar = el('div', 'lupe blaettern'), nr = el('span'), wait4 = el('p', 'lade', T('WIRD GELESEN')), btn = (t, d, label) => { const b = el('button', '', t); b.title = T(label); b.setAttribute('aria-label', b.title); b.onclick = () => box.turn(d); return b; }, prev = btn('‹', -1, 'Vorherige Seite'), next = btn('›', 1, 'Nächste Seite');
    const face = () => { nr.textContent = `${page + 1} / ${pages}`; prev.disabled = !page; next.disabled = page === pages - 1; bar.hidden = pages < 2; };
    const show = async k => { const id = ++wish; page = k; face(); try { const n = await doc.image(k, 1300); if (id !== wish || !box.isConnected) return; still(); Object.assign(to, { z: 1, x: 0, y: 0 }); Object.assign(v, to); m.style.transform = ''; whole = full = null; delete box.dataset.scharf; m.onload = () => { m.onload = null; wait4.remove(); base(); box.dataset.seite = k + 1; if (stage?.box === box) sharp(); }; m.src = n.src; kick(); } catch (x) { if (id === wish && box.isConnected && stage?.box !== box) { doc.end(); const p = el('p', '', T(warum(x))); p.it = it; box.replaceWith(p); settle(); } } };
    box.turn = d => { const k = clamp(page + d, 0, pages - 1); if (k !== page && !stage?.moving) show(k); }; box.end = doc.end; box.classList.add('akte'); bar.hidden = true; bar.append(prev, nr, next); box.append(wait4, bar); doc.ready.then(d => { pages = d.pages; show(0); }, x => { if (!box.isConnected) return; doc.end(); box.replaceWith(el('p', '', T(warum(x)))); settle(); });
  }
  m.crossOrigin = 'anonymous'; m.draggable = false; if (doc) paged(); else { m.alt = it.name; m.onload = base; m.onerror = () => { if (!m.dataset.a && WEBPIC.test(ext(it))) { m.dataset.a = 1; m.src = dm('file', it); } else { box.remove(); settle(); } }; m.src = dm('thumb', it, 1024); }
  go.append(icon(ICON.full)); go.title = T('Vollbild'); go.setAttribute('aria-label', go.title); go.onclick = grow; fact.textContent = '×1' + (1.1).toLocaleString(LOC)[1] + '0'; tag.append(el('b', '', 'ENHANCE'), fact, ...(doc ? [] : [dye()]), go); lay.hidden = true;
  box.tabIndex = 0; box.title = T('Mausrad vergrößert, Ziehen verschiebt, Doppelklick füllt den Schirm'); box.style.aspectRatio = ratio; box.it = it; box.prepend(m, lay, tag); return box;
}

function player(it, video) {
  const box = el('div', 'player' + (video ? ' film' : '')), m = el(video ? 'video' : 'audio'), bar = el('div', 'bar'), time = el('span', 'time', '0:00'), len = () => isFinite(m.duration) ? m.duration : 0;
  const btn = (d, label, f) => { const b = el('button'); b.append(icon(d)); b.title = T(label); b.setAttribute('aria-label', b.title); b.onclick = f; return b; }, face = (b, d, label) => { b.firstChild.firstChild.setAttribute('d', d); b.title = T(label); b.setAttribute('aria-label', b.title); };
  const toggle = () => m.paused ? m.play().catch(() => {}) : m.pause();
  box.m = m; box.it = it;
  const play = btn(ICON.play, 'Abspielen', toggle), quiet = btn(ICON.loud, 'Ton aus', () => { m.muted = !m.muted; });
  const seek = track('seek wave', 'Position', v => { m.currentTime = v * len(); draw(); }, d => { m.currentTime = clamp(m.currentTime + d * 5, 0, len()); }), vol = track('vol', 'Lautstärke', v => { m.muted = false; m.volume = loud = v; }, d => { m.muted = false; m.volume = loud = clamp(m.volume + d * .1, 0, 1); });
  seek.tell = v => len() ? clock(v * len()) : ''; play.className = 'go';
  // die form: aus der datei gelesen oder nach und nach mitgeschrieben
  const pic = el('canvas'), wave = box.wave = { form: null, own: { peak: new Float32Array(COLS), rms: new Float32Array(COLS) }, was: 0, t0: 0 }, stop = m.stop = new AbortController(); seek.prepend(pic);
  const ink = () => { const l = len(), k = wave.form ? expo((performance.now() - wave.t0) / 700) : 1; drawWave(pic, wave.form || wave.own, l ? m.currentTime / l : 0, l, k); if (k < 1 && m.paused && m.isConnected) requestAnimationFrame(ink); }; box.ink = ink;
  const jot = () => { // mitschreiben, solange die ganze form nicht bekannt ist
    const l = len(), at = l && Math.min(COLS - 1, Math.floor(m.currentTime / l * COLS)); if (wave.form || !m.ear || !sounds() || spek.m !== m || !l) return (wave.was = at); const t = spek.time; m.ear.getFloatTimeDomainData(t); let p = 0, r = 0; for (let i = 2048; i < 4096; i++) { const e = Math.abs(t[i]); if (e > p) p = e; r += e * e; }
    const a = at - wave.was > 0 && at - wave.was < 40 ? wave.was + 1 : at; for (let i = a; i <= at; i++) { wave.own.peak[i] = Math.max(wave.own.peak[i], p / m.volume); wave.own.rms[i] = Math.max(wave.own.rms[i], Math.sqrt(r / 2048) / m.volume); } wave.was = at;
  };
  const read = () => { if (wave.asked || it.size > 12e7 || !(len() > 0 && len() < 1200)) return; wave.asked = true; setTimeout(() => { if (!stop.signal.aborted) formOf(it, stop.signal).then(f => { if (f && m.isConnected) { wave.form = f; wave.t0 = performance.now(); ink(); } }, () => {}); }, 200); };
  const draw = () => { const l = len(); read(); jot(); ink(); seek.show(l ? m.currentTime / l : 0, clock(m.currentTime)); time.textContent = `${clock(m.currentTime)} / ${clock(l)}`; };
  const run = () => { draw(); if (!m.paused && m.isConnected) requestAnimationFrame(run); };
  let idle; const wake = () => { box.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (!m.paused) box.classList.add('idle'); }, 2200); };
  m.onplay = () => { listen(m); face(play, ICON.stop, 'Anhalten'); box.classList.add('runs'); run(); wake(); }; m.onpause = () => { face(play, ICON.play, 'Abspielen'); box.classList.remove('runs', 'idle'); draw(); };
  m.onseeked = m.ontimeupdate = draw; m.onvolumechange = () => { const v = m.muted ? 0 : m.volume; vol.show(v); face(quiet, v ? ICON.loud : ICON.mute, v ? 'Ton aus' : 'Ton an'); };
  let probe = false; m.onloadedmetadata = () => {
    if (video && m.videoWidth) { m.style.aspectRatio = m.videoWidth / m.videoHeight; settle(); }
    if (m.duration === Infinity) { probe = true; m.currentTime = 1e7; } draw(); // aufnahmen ohne längenangabe: einmal ans ende springen, dann ist sie bekannt
  };
  m.ondurationchange = () => { if (probe && isFinite(m.duration)) { probe = false; m.currentTime = 0; } draw(); };
  m.onerror = () => { if (m.isConnected && m.hasAttribute('src')) { box.replaceChildren(el('p', '', T('Dieses Format spielt die Vorschau nicht ab. Mit ÖFFNEN startet dein eigenes Programm.'))); settle(); } };
  m.crossOrigin = 'anonymous'; m.preload = 'metadata'; m.volume = loud; m.src = dm('file', it); m.onvolumechange(); draw();
  const row = el('div', 'row'); row.append(play, time, quiet, vol); bar.append(seek, row); box.append(m, bar);
  if (video) { const big = el('div', 'big'); big.append(icon(ICON.play)); box.insertBefore(big, bar); const full = wholeScreen(box, m, () => [m.videoWidth, m.videoHeight], { first: play, after: wake }); row.append(dye(), btn(ICON.full, 'Vollbild', full)); m.onclick = toggle; m.ondblclick = full; }
  box.onpointermove = wake; box.onkeydown = e => { if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); e.stopPropagation(); toggle(); } }; return box;
}
// was läuft, läuft beim weiterstöbern unten rechts weiter. es ist immer dasselbe element, darum setzt der ton nicht aus
let deck = null;
function hush(m) { if (!m) return; m.pause(); m.stop?.abort(); m.removeAttribute('src'); m.tap?.disconnect(); if (spek.m === m) spek.m = null; }
function closeDeck() { if (!deck) return; hush(deck.box.m); deck = null; const d = $('#deck'); d.hidden = true; d.replaceChildren(); showList(); }
function park(box) {
  closeDeck(); deck = { box, it: box.it }; const d = $('#deck'), { f, b } = tafel('LÄUFT WEITER'), t = el('button', 'titel', box.it.name), x = el('button', 'kreuz', '×'); t.title = box.it.path; t.onclick = () => goFind(box.it); x.title = T('Schließen'); x.setAttribute('aria-label', x.title); x.onclick = () => { cv.focus(); closeDeck(); };
  b.append(t, box); f.append(x); d.replaceChildren(f); d.hidden = false; box.ink?.(); anim(d, [{ clipPath: 'inset(100% -40px -20px 60%)' }, { clipPath: 'inset(-40px -40px -20px -20px)' }], { duration: 520 }); showList();
  box.m.addEventListener('ended', () => setTimeout(() => { if (deck?.box === box && box.m.ended && !stage) closeDeck(); }, 2500), { once: true });
}
function look(n) {
  if (stage) { stage.next = n; return; } // auf dem vollen schirm bleibt die tafel, wie sie ist
  const p = $('#panel'), change = n !== sel; if (n ? n.item?.path !== sel?.item?.path : sel) chime(n ? 'file' : 'shut'); sel = n; const was = p.querySelector('.player'), old = p.querySelector('.bild, .blatt'), shot = old && n?.item && old.it.path === n.item.path && old.it.mtime === n.item.mtime ? old : null; let same = null;
  if (old?.end) queueMicrotask(() => { if (!old.isConnected) old.end(); });
  if (was) { if (n?.item?.path === was.it.path) same = was; else if (was.m.paused || was.m.ended) hush(was.m); else park(was); } if (deck && n?.item?.path === deck.it.path) { same = deck.box; deck = null; $('#deck').hidden = true; }
  const list = [...marked.values()];
  if (!n && !list.length) { p.hidden = true; p.replaceChildren(); $('#meters').classList.remove('weg'); return; }
  if (change) lookAt = performance.now();
  const act = el('div', 'acts'), btn = (t, f, c) => { const b = el('button', c, T(t)); b.onclick = f; act.append(b); };
  if (list.length) { // mehrere auf einmal
    sel = null; const { f, b } = tafel('AUSWAHL'); const h = el('h2', '', T(list.length === 1 ? '{0} OBJEKT' : '{0} OBJEKTE', list.length));
    b.append(h, bars(list.slice(0, 8).map(i => [i.dir ? 'EIN ORDNER' : size(i.size), i.name]))); if (list.length > 8) b.append(el('p', '', T('… und {0} weitere', list.length - 8)));
    btn('KOPIEREN', () => take(list), 'main'); btn('LÖSCHEN', () => remove(list)); btn('AUFHEBEN', () => { marked.clear(); look(null); settle(); }); b.append(act);
    p.className = 'tafel'; p.replaceChildren(f);
  } else {
    const it = n.item, k = kind(it), e = ext(it), sheet = !it.dir && TABELLE.test(e), isText = (TEXT.test(e) || e === 'doc') && !it.dir && !sheet, { f, b } = tafel(isText ? 'FILE DATA' : it.dir ? 'DIRECTORY' : 'EXTRACTED FILE');
    const h = el('h2', '', it.name); h.prepend(el('small', '', it.dir ? T('EIN ORDNER') : `${T(k)}  /  ${e.toUpperCase() || T('OHNE ENDUNG')}`)); const v = el('div', 'view'); b.append(h, v);
    const facts = [...(it.dir ? [] : [['UMFANG', size(it.size)]]), ['GEÄNDERT', when(it.mtime)], ['PFAD', it.path]];
    if (isText) { const pre = el('pre', '', '…'); v.append(pre); (e === 'doc' ? altText(it) : api.text(it.path)).then(t => { if (sel !== n) return; pre.textContent = (t.text || T('(LEER)')) + (t.cut ? '\n…' : ''); anim(pre, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }], { duration: 700, easing: 'steps(18)' }); }, x => (pre.textContent = T(x.message))); b.append(bars(facts)); }
    else if (sheet) { v.append(shot || tabelle(it)); b.append(bars(facts)); }
    else if (!it.dir && SEITEN.test(e)) { v.append(shot || picture(it, .707, akte(it))); b.append(bars(facts)); }
    else if (k === 'BILDER') { const im = thumb(it); v.append(shot || picture(it, im ? im.naturalWidth / im.naturalHeight : 1.5)); b.append(bars(facts)); }
    else {
      if (PLAYS.test(e)) v.append(same?.m.isConnected && !same.m.error ? same : player(it, k === 'VIDEOS'));
      const all = itemsOf(dirNode()).reduce((a, i) => a + (i.dir ? 0 : i.size), 0) || it.size || 1, r = el('div', 'meshrow'), c = el('div');
      if (!it.dir) { c.append(el('small', '', T('{0} % DES ORDNERS', num(Math.min(100, it.size / all * 100))))); r.append(mesh(it.size / all)); } c.append(bars(facts)); r.append(c); r.style.marginTop = '10px'; b.append(r);
    }
    if (it.dir) { btn('ÖFFNEN', () => open(n), 'main'); btn('IN NEUEM TAB', () => openTab(n, true)); if (!isList(n)) btn('ALS LISTE', () => toggleList(n)); } else btn('ÖFFNEN', () => api.open(it.path).catch(x => note(x.message)), 'main');
    if (coarse.matches && n.parent === cur() && n.parent !== home && dirNode() && n.type !== 'drive') btn('MARKIEREN', () => mark(n)); // ohne strg-taste: danach markiert jedes tippen weiter
    btn('KOPIEREN', () => take([it])); btn('UMBENENNEN', () => rename(it)); btn('EXPLORER', () => api.reveal(it.path)); btn('LÖSCHEN', () => remove([it]));
    if (!it.dir) api.visit(it.path);
    b.append(act); p.className = 'tafel' + (isText ? ' cy' : '') + (sheet ? ' breit' : ''); p.replaceChildren(f);
  }
  p.hidden = false; if (same) { $('#deck').replaceChildren(); same.ink?.(); showList(); }
  if (change) anim(p, [{ clipPath: 'inset(-20px 100% 96% -20px)', opacity: 0 }, { clipPath: 'inset(-20px -20px 94% -20px)', opacity: 1, offset: .38 }, { clipPath: 'inset(-20px)', opacity: 1 }], { duration: 720, delay: n ? 240 : 0 });
}

// ---------- handeln ----------
// doppelklick auf eine datei: lieder und videos laufen gleich hier, alles andere öffnet windows
function launch(it) {
  const out = () => api.open(it.path).catch(x => note(x.message)), box = $('#panel .player'); if (prefs.dbl === 'ÖFFNEN' || !PLAYS.test(ext(it)) || box?.it?.path !== it.path || box.m.error) return out();
  box.m.play().catch(() => { if (box.m.error) out(); });
}
function take(list) { if (busy) return; buffer = list.map(i => ({ ...i })); marked.clear(); look(null); settle(); hud(); }
async function put(mode, list, dest) {
  if (busy || !list?.length) return; busy = true; if (mode === 'move' && deck && list.some(i => within(deck.it.path, i.path))) closeDeck();
  const G = $('#gauge'), big = G.querySelector('b'), sub = G.querySelector('i'), v = G.querySelector('.v'); big.textContent = '0'; sub.textContent = ''; v.style.strokeDasharray = '0 100';
  const show = setTimeout(() => { G.hidden = false; anim(G, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500 }); }, 200);
  let r, err; try { r = await api.drop({ sources: list.map(i => i.path), dest, mode }); } catch (e) { err = e; }
  clearTimeout(show); if (!G.hidden && !err) { big.textContent = r.cancelled ? big.textContent : '100'; v.style.strokeDasharray = r.cancelled ? v.style.strokeDasharray : '100 0'; await wait(350); } G.hidden = true; busy = false;
  chime(err ? 'fail' : r.cancelled ? 'shut' : 'done'); if (err) note(err.message); else { note(r.cancelled ? 'Abgebrochen. Fertige Kopien bleiben liegen.' : T(`{0} ${list.length === 1 ? 'Objekt' : 'Objekte'} ${mode === 'copy' ? 'kopiert' : 'verschoben'}`, list.length) + (r.skipped ? T(', {0} Verknüpfungen übersprungen', r.skipped) : '')); if (list === buffer) buffer = null; }
  await refresh(); hud();
}
api.onprogress(p => { if (!busy) return; const q = p.total ? Math.floor(p.done / p.total * 100) : 100; $('#gauge b').textContent = q; $('#gauge i').textContent = p.name; $('#gauge .v').style.strokeDasharray = `${q} 100`; });
$('#gauge button').onclick = () => api.cancel();

let closeAsk = null;
function ask(tab, fill, choices, x) { // x: mit kreuz oben rechts
  const o = $('#ask'); closeAsk?.(null); chime('ask');
  return new Promise(res => {
    const { f, b } = tafel(tab), t = el('div', 'tafel'); const done = v => { chime('shut'); closeAsk = null; o.hidden = true; res(v); }; closeAsk = done; fill(b, done);
    const a = el('div', 'acts'); choices.forEach(([l, fn], i) => { const x = el('button', i ? '' : 'main', T(l)); x.onclick = () => fn ? fn(done) : done(l); a.append(x); }); b.append(a);
    t.append(f); if (x) { const k = el('button', 'kreuz', '×'); k.title = T('Schließen'); k.setAttribute('aria-label', k.title); k.onclick = () => done(null); t.append(k); } o.replaceChildren(t); o.hidden = false; anim(t, [{ clipPath: 'inset(-20px 100% 90% -20px)' }, { clipPath: 'inset(-20px -20px 88% -20px)', offset: .4 }, { clipPath: 'inset(-20px)' }], { duration: 620 });
    (b.querySelector('input') || a.firstChild).focus();
  });
}
function askName(tab, value, run) {
  const i = el('input'), er = el('p', 'err'); i.value = value; i.spellcheck = false;
  const send = async d => { try { d(await run(i.value)); } catch (e) { chime('fail'); er.textContent = T(e.message); } };
  return ask(tab, (b, d) => { b.append(i, er); i.onkeydown = e => { if (e.key === 'Enter') send(d); }; setTimeout(() => { const k = value.lastIndexOf('.'); i.setSelectionRange(0, k > 0 ? k : value.length); }); }, [['OK', send], ['ABBRECHEN', d => d(null)]]);
}
async function newFolder() { const d = dirNode(), p = await askName('NEUER ORDNER', T('Neuer Ordner'), name => api.mkdir({ dir: d.item.path, name })); if (p) refresh(); }
async function rename(it) { const p = await askName('UMBENENNEN', it.name, name => { if (deck && within(deck.it.path, it.path)) closeDeck(); return api.rename({ from: it.path, name }); }); if (!p) return; if (buffer) for (const b of buffer) if (b.path === it.path) { b.path = p; b.name = p.split(DIV).pop(); } look(null); aim(); refresh(); }
// löschen ist nur vorführung: der hauptprozess kennt keinen löschbefehl für nutzerdateien
async function remove(list) {
  const a = await ask('LÖSCHEN  /  NUR VORFÜHRUNG', b => b.append(el('h2', '', list.length === 1 ? list[0].name : T('{0} OBJEKTE', list.length)), el('p', '', T('Verschwindet nur aus dieser Ansicht. Auf der Platte bleibt alles, wie es ist.'))), [['LÖSCHEN'], ['BEHALTEN']]);
  if (a !== 'LÖSCHEN') return;
  const ps = list.map(i => i.path); ps.forEach(p => pretend.add(p)); marked.clear(); look(null); await refresh(false); aim();
  note(T('{0} ausgeblendet, nichts wurde gelöscht.', ps.length), 'ZURÜCKHOLEN', () => { ps.forEach(p => pretend.delete(p)); refresh(false); });
}
let noteT; function note(t, l, f) { chime('note'); const n = $('#note'); n.replaceChildren(TEXTE[t] ? T(t) : t); if (l) { const b = el('button', '', T(l)); b.onclick = () => { n.classList.remove('on'); f(); }; n.append(b); } n.classList.add('on'); anim(n, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'polygon(0 0, calc(100% - 13px) 0, 100% 100%, 0 100%)' }], { duration: 300, easing: 'steps(8)' }); clearTimeout(noteT); noteT = setTimeout(() => n.classList.remove('on'), l ? 7000 : 3600); }

// das feld filtert den offenen ast sofort, darunter erscheinen treffer aus allen unterordnern. auf HOME gilt die suche allen laufwerken
const hunt = { id: 0, list: [], at: -1, done: true, base: '', t: 0, seen: 0, fresh: false };
function openFind(c) { const f = $('#find'); if (c !== undefined) f.value = c; f.focus(); if (c) f.oninput(); else f.select(); }
const chase = on => $('#such').classList.toggle('jagt', on);
function halt(keep) { clearTimeout(hunt.t); hunt.id++; hunt.list = []; hunt.at = -1; hunt.done = true; hunt.seen = 0; hunt.fresh = true; chase(false); if (!keep) $('#funde').hidden = true; api.unsearch().catch(() => {}); }
function track2(q) {
  halt(q.length > 1); if (q.length < 2) return; const d = dirNode(), id = hunt.id; hunt.done = false; hunt.base = d ? inDir(d.item.path) : ''; chase(true);
  hunt.t = setTimeout(() => api.search({ id, q, deep: !!d, dirs: d ? [d.item.path] : home.kids.filter(k => k.type === 'drive').map(k => k.item.path) }).catch(x => { if (id === hunt.id) note(x.message); }), 240);
}
api.onfound(r => { if (r.id !== hunt.id) return; const from = hunt.list.length; hunt.list.push(...r.items.filter(i => !pretend.has(i.path))); hunt.done = r.done; hunt.seen = r.seen; if (r.done) chase(false); showFinds(from); });
function decode(e, text, then) { // der name entziffert sich von links nach rechts
  const G = 'ABCDEFGHKLMNPRSTUVXYZ0123456789/#=+', t0 = performance.now(), len = 260 + text.length * 5, step = () => { const k = (performance.now() - t0) / len; if (k >= 1 || !e.isConnected) return then(); const n = Math.floor(k * text.length); e.textContent = text.slice(0, n) + [...text.slice(n, n + 9)].map(c => c === ' ' ? c : G[Math.random() * G.length | 0]).join(''); requestAnimationFrame(step); }; step();
}
function showFinds(from) {
  const p = $('#funde'); if (p.hidden) { const { f, b } = tafel(''), s = el('div', 'stand'); s.append(el('span'), el('b')); b.append(s, el('div', 'funde')); p.replaceChildren(f); p.hidden = false; hunt.fresh = true; anim(p, [{ clipPath: 'inset(-20px -20px 100% 60%)' }, { clipPath: 'inset(-20px -20px 90% -20px)', offset: .45 }, { clipPath: 'inset(-20px)' }], { duration: 420 }); }
  const box = p.querySelector('.funde'), q = $('#find').value.trim().toLowerCase(), [info, state] = p.querySelector('.stand').children; if (hunt.fresh) { hunt.fresh = false; from = 0; box.replaceChildren(); } box.querySelector('p')?.remove();
  p.querySelector('.tab').textContent = T('{0} TREFFER', hunt.list.length); info.textContent = T('{0} ORDNER GEPRÜFT', num(hunt.seen)); state.textContent = T(hunt.done ? 'FERTIG' : 'LÄUFT'); state.className = hunt.done ? '' : 'an';
  hunt.list.slice(from).forEach((it, k) => {
    const nr = from + k + 1, r = el('button', it.dir ? 'dir' : ''), n = el('b'), i = it.name.toLowerCase().indexOf(q), last = () => n.replaceChildren(it.name.slice(0, i), el('mark', '', it.name.slice(i, i + q.length)), it.name.slice(i + q.length)), way = it.path.slice(hunt.base.length, -it.name.length - 1), t = el('span');
    t.append(n, el('small', '', way.split(DIV).filter(Boolean).join('  ›  ') || DIV)); r.append(el('i', '', String(nr).padStart(2, '0')), t, el('em', '', it.dir ? T('EIN ORDNER') : short(ext(it).toUpperCase(), 5))); r.title = it.path; r.tabIndex = -1; r.onclick = () => goFind(it); box.append(r); if (nr > 14 || calm) last(); else decode(n, it.name, last);
  });
  if (!hunt.list.length && hunt.done) box.append(el('p', '', T(hunt.base ? 'In den Unterordnern nichts gefunden.' : 'NICHTS GEFUNDEN')));
}
async function goFind(it) { // ast bis zum treffer aufbauen, eine datei gleich zeigen
  cv.focus(); closeFind(true); const dir = it.dir ? it.path : it.path.slice(0, it.path.lastIndexOf(DIV) + 1); await jump(dir); if (it.dir) return;
  let n = cur(); if (!n.item || !same(n.item.path, dir)) return;
  for (let i = 0; i < 4; i++) { if (n.rows) return pickRow(n, it); const k = n.kids.find(k => k.type === 'file' && k.item.path === it.path); if (k) { look(k); return settle(); } const m = n.kids.find(k => k.type === 'group' && k.items.some(i => i.path === it.path)); if (!m) return; await open(m); if (cur() !== m) return; n = m; }
}
$('#find').oninput = () => { const q = $('#find').value.trim(); $('#leer').hidden = !$('#find').value; if (dirNode()) { query = q; look(null); refresh(false); } track2(q); };
$('#find').onkeydown = e => { // pfeile wandern durch die treffer, enter springt hin
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = hunt.list.length; if (d && n) { e.preventDefault(); e.stopPropagation(); hunt.at = clamp(hunt.at + d, 0, n - 1); [...document.querySelectorAll('.funde button')].forEach((b, i) => { b.classList.toggle('on', i === hunt.at); if (i === hunt.at) b.scrollIntoView({ block: 'nearest' }); }); }
  else if (e.key.startsWith('Arrow')) e.stopPropagation();
  else if (e.key === 'Enter') { const it = hunt.list[hunt.at] || (!dirNode() || !(cur().rows || cur().kids).length ? hunt.list[0] : null); if (it || !query) { e.preventDefault(); e.stopPropagation(); } if (it) goFind(it); }
};
$('#leer').onclick = () => closeFind(); $('#such').onclick = e => { if (e.target !== $('#leer')) $('#find').focus(); };
function closeFind(silent) { const f = $('#find'), was = document.activeElement === f; if (!f.value && !was) return; f.value = ''; $('#leer').hidden = true; halt(); if (was) cv.focus(); if (query) { query = ''; if (!silent) refresh(false); } }

// ---------- eingabe ----------
let drag = null, peekT;
// beim ziehen: liegt der zeiger auf einem ordner unten rechts oder auf der freien leiste daneben?
const shortAt = e => { const x = document.elementFromPoint(e.clientX, e.clientY)?.closest('.short, #shorts'); if (x) return x; const r = $('#shorts').getBoundingClientRect(); return e.clientY > r.top - 12 && e.clientX > r.left - 60 ? $('#shorts') : null; };
const aimShort = x => { for (const b of document.querySelectorAll('.short.drop, #shorts.drop')) if (b !== x) b.classList.remove('drop'); x?.classList.add('drop'); };
function pick(px, py) {
  const [x, y] = toWorld(px, py), pad = 4 / cam.z; let best = null;
  for (const p of path) for (const n of [p, ...p.kids]) { if (n.grow < .6) continue; const b = n.open ? [-32, -30, 40 + n.tw * 1.35, 30] : boxOf(n); if (x > n.x + b[0] - pad && x < n.x + b[2] + pad && y > n.y + b[1] - pad && y < n.y + b[3] + pad) best = n; }
  return best;
}
const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
// finger: einer verschiebt das geflecht, zwei zoomen und verschieben zugleich, langes drücken wirkt wie der rechtsklick.
// eine datei zieht der finger erst nach langem drücken, sonst würde jedes verschieben, das auf einem knoten beginnt, zum kopieren
const fingers = new Map(); let pinch = null, holdT = 0;
const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
function startPinch() { const t = two(); pinch = { d: t.d, z: cam.z, wx: (t.mx - vw() / 2) / cam.z + cam.x, wy: (t.my - vh() / 2) / cam.z + cam.y }; clearTimeout(holdT); drag = null; aimShort(null); hoverTo(null); }
function movePinch() { const t = two(), z = clamp(pinch.z * t.d / pinch.d, .12, 2.6); cam.z = cam.tz = z; cam.x = cam.tx = pinch.wx - (t.mx - vw() / 2) / z; cam.y = cam.ty = pinch.wy - (t.my - vh() / 2) / z; cam.vx = cam.vy = cam.vz = 0; }
function menuAt(n) { if (n?.type === 'host') return; if (n?.open && n !== home) return toggleList(n); if (n?.item && !n.open && n.type !== 'drive') { marked.clear(); look(n); settle(); } } // was der rechtsklick tut
cv.addEventListener('pointerdown', e => {
  if (e.button) return; const popped = !$('#names').hidden; showNames(null); try { cv.setPointerCapture(e.pointerId); } catch {} cv.focus(); const [mx, my] = spot(e), touch = touchy(e);
  if (touch) { fingers.set(e.pointerId, [mx, my]); if (fingers.size === 2) return startPinch(); if (fingers.size > 2) return; }
  const n = pick(mx, my), grab = n && n.parent === cur() && dirNode() && (n.type === 'file' || n.type === 'dir') ? n : null;
  const d = drag = { x: mx, y: my, mx, my, cx: cam.x, cy: cam.y, node: touch ? null : grab, hit: n, on: false, touch, popped };
  if (touch) { clearTimeout(holdT); holdT = setTimeout(() => { if (drag !== d || d.on) return; d.held = true; d.node = grab; if (n) hoverTo(n); navigator.vibrate?.(12); }, 480); }
});
cv.addEventListener('pointermove', e => {
  const [mx, my] = spot(e);
  if (touchy(e)) { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [mx, my]); if (pinch) { if (fingers.size >= 2) movePinch(); return; } }
  if (drag) {
    if (!drag.on && Math.hypot(mx - drag.x, my - drag.y) > (drag.touch ? 10 : 6)) { drag.on = true; clearTimeout(holdT); }
    if (drag.on) { drag.mx = mx; drag.my = my; if (drag.node) aimShort(shortAt(e)); if (!drag.node) { cam.x = cam.tx = drag.cx - (mx - drag.x) / cam.z; cam.y = cam.ty = drag.cy - (my - drag.y) / cam.z; cam.vx = cam.vy = 0; return; } }
  }
  if (touchy(e) && !(drag?.on && drag.node)) return; // ein finger kennt kein überfahren, nur beim ziehen einer datei leuchtet das ziel
  const n = pick(mx, my), other = n !== hover; overFar(!n && !drag && atFar(mx, my)); if (other) hoverTo(n); toward(e.clientX, e.clientY); if (!other) return; clearTimeout(peekT);
  if (n?.type === 'dir' && !n.peek && !n.open) peekT = setTimeout(() => api.peek(n.item.path).then(p => (n.peek = p), () => {}), 140);
});
cv.addEventListener('pointerleave', () => { overFar(false); if (!drag) hoverTo(null); });
api.onunfull(() => stage?.leave());
cv.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; clearTimeout(holdT); drag = null; aimShort(null); });
let tap = null;
cv.addEventListener('pointerup', async e => {
  if (touchy(e)) { // nach dem zoomen mit zwei fingern verschiebt der übrige finger weiter, ein tippen ist es nicht mehr
    fingers.delete(e.pointerId); clearTimeout(holdT);
    if (pinch) { if (fingers.size < 2) { pinch = null; const f = [...fingers.values()][0]; if (f) drag = { x: f[0], y: f[1], mx: f[0], my: f[1], cx: cam.x, cy: cam.y, node: null, hit: null, on: true, touch: true }; } return; }
  }
  const d = drag; drag = null; if (!d) return; const [mx, my] = spot(e);
  if (d.held && !d.on) { hoverTo(null); return menuAt(d.hit); } // lange gedrückt und nicht gezogen
  if (d.on) { // eine datei auf einen anderen ast ziehen
    aimShort(null); if (!d.node) return; const over = shortAt(e); if (over && !over.path) { if (d.node.type === 'dir') addShort(d.node.item); return; }
    const t = over ? { item: { path: over.path } } : pick(mx, my); if (!t || t === d.node || !over && !['dir', 'drive'].includes(t.type)) return;
    const list = marked.has(d.node.item.path) ? [...marked.values()] : [d.node.item], move = list.every(i => driveOf(i.path) === driveOf(t.item.path));
    const a = await ask('ÜBERTRAGEN', b => b.append(el('h2', '', list.length === 1 ? list[0].name : T('{0} OBJEKTE', list.length)), el('p', '', T('nach {0}', t.item.path))), [['KOPIEREN'], ...(move ? [['VERSCHIEBEN']] : []), ['ABBRECHEN']]);
    if (a === 'KOPIEREN' || a === 'VERSCHIEBEN') { marked.clear(); look(null); put(a === 'KOPIEREN' ? 'copy' : 'move', list, t.item.path); } return;
  }
  const n = d.hit; if (tap && !e.ctrlKey && performance.now() - tap.t < 480 && (sel === tap.n)) { if (d.touch) { const it = tap.n.item; tap = null; launch(it); } return; } tap = null; // der zweite klick gilt noch demselben knoten, auch wenn das geflecht schon weiterrückt. mit dem finger ist er der doppelklick
  if (d.touch) hoverTo(null);
  if (!n && atFar(mx, my)) { overFar(false); return plunge(); } // die blasse ebene im hintergrund
  if (!n) { if (sel || marked.size) { marked.clear(); look(null); settle(); fold(); } else emptied(d); return; }
  if ((e.ctrlKey || (d.touch && marked.size)) && n.item && n.type !== 'drive' && n.parent !== home && !n.open) return mark(n); // mit dem finger: ist schon etwas markiert, markiert jedes tippen weiter
  if (marked.size) { marked.clear(); look(null); }
  if (n.type === 'file') { if (!e.ctrlKey) tap = { n, t: performance.now() }; if (sel === n) return; look(n); settle(); } else open(n);
});
let emptyAt = 0;
function emptied(d) { // klick ins leere geht eine stufe zurück. was offen darüber liegt, geht zuerst zu. ein doppelklick zählt einmal
  if (!d.touch && (d.popped || performance.now() - emptyAt < 260)) return; emptyAt = performance.now(); if ($('#find').value) return closeFind(); back();
}
function mark(n) { chime('tap'); const p = n.item.path; marked.has(p) ? marked.delete(p) : marked.set(p, n.item); look(null); settle(); }
cv.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
cv.addEventListener('auxclick', e => { if (e.button === 1) openTab(pick(...spot(e))); }); // mittlere taste: im hintergrund öffnen
cv.addEventListener('dblclick', e => { if (touched()) return; if (tap && !e.ctrlKey && sel === tap.n) launch(tap.n.item); tap = null; });
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (!touched()) menuAt(pick(...spot(e))); });
// touchpad: zwei finger verschieben das geflecht, auseinanderziehen zoomt. chromium meldet beides als rad, das zoomen mit strg
// ein rad mit feinen rasten schickt genauso krumme schritte wie ein touchpad. nur dieses bewegt sich in einem ereignis nach beiden seiten.
// unter windows zoomt das rad deshalb, bis sich ein touchpad so verraten hat. unter linux gelten krumme schritte gleich als touchpad
let padUntil = 0, padSeen = !WIN;
const fromPad = e => { if (prefs.wheel === 'ZOOMEN') return false; const t = performance.now(); if (!e.ctrlKey && !e.shiftKey && e.deltaMode === 0 && e.deltaX && e.deltaY) padSeen = true; const pad = padSeen && !e.ctrlKey && e.deltaMode === 0 && (e.deltaX !== 0 || (e.wheelDeltaY && e.wheelDeltaY % 120 !== 0)); if (pad) padUntil = t + 300; return pad || (!e.ctrlKey && t < padUntil); };
// verschieben folgt den fingern unmittelbar, ohne die feder der kamera. sonst läuft das geflecht nach und schießt übers ziel
const zoomAt = (mx, my, f) => { const z = clamp(cam.tz * f, .12, 2.6), wx = (mx - vw() / 2) / cam.tz + cam.tx, wy = (my - vh() / 2) / cam.tz + cam.ty; cam.tx = wx - (mx - vw() / 2) / z; cam.ty = wy - (my - vh() / 2) / z; cam.tz = z; };
cv.addEventListener('wheel', e => { e.preventDefault(); showNames(null); if (fromPad(e)) { cam.x = cam.tx += e.deltaX / cam.z; cam.y = cam.ty += e.deltaY / cam.z; cam.vx = cam.vy = 0; return; }
  zoomAt(...spot(e), Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014))); }, { passive: false });
// x11 kennt kein zusammenziehen auf dem touchpad. touchegg schickt es stattdessen als strg + plus/minus. gezoomt wird dort, wo der zeiger steht
let ptr = [innerWidth / 2, innerHeight / 2]; addEventListener('pointermove', e => { ptr = [e.clientX, e.clientY]; }, true);
addEventListener('keydown', e => {
  if (!e.ctrlKey) return; const d = { NumpadAdd: 1, NumpadSubtract: -1 }[e.code] ?? { '+': 1, '=': 1, '-': -1 }[e.key]; if (!d) return;
  e.preventDefault(); e.stopImmediatePropagation(); const f = 1.1 ** d, under = document.elementsFromPoint(...ptr), pic = under.find(x => x.classList?.contains('bild'));
  if (pic) return void pic.dispatchEvent(new CustomEvent('zoomkey', { detail: { f, x: ptr[0], y: ptr[1] } }));
  if (stage || closeAsk || pile || !home || !under.includes(cv)) return; showNames(null); const r = cv.getBoundingClientRect(); zoomAt(ptr[0] - r.left, ptr[1] - r.top, f);
}, true);
addEventListener('mouseup', e => { if (e.button === 3 && !closeAsk) pile ? pile.pick(null) : back(); });
addEventListener('keydown', e => {
  if (stage) { if (e.key === 'Escape') { e.preventDefault(); stage.leave(); } return; } if (closeAsk) { if (e.key === 'Escape') closeAsk(null); return; } if (!home) return; if (pile) return pileKey(e);
  const f = document.activeElement === $('#find');
  if (e.key === 'Escape') { if (f || $('#find').value) return closeFind(); if (sel || marked.size) { marked.clear(); look(null); settle(); return fold(); } return back(); }
  if (e.ctrlKey && /^[tw]$/i.test(e.key)) { e.preventDefault(); return void (e.key.toLowerCase() === 't' ? newTab() : closeTab(tab)); }
  if (e.ctrlKey && e.key.toLowerCase() === 'e') { e.preventDefault(); return void hopTo(); }
  if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); return turnTabs(e.shiftKey ? -1 : 1); }
  if (f && e.key !== 'Enter' && !e.key.startsWith('Arrow')) return;
  const it = marked.size ? [...marked.values()] : sel ? [sel.item] : [];
  if (e.ctrlKey) {
    const k = e.key.toLowerCase(); if (k === ',') return setup(); if (String(getSelection())) return;
    if (k === 'c' && it.length) take(it); else if (k === 'v' && buffer && dirNode()) put('copy', buffer, dirNode().item.path); else if (k === 'f') { e.preventDefault(); openFind(''); }
    else if (k === 'a' && dirNode()) { e.preventDefault(); const l = cur().type === 'group' ? cur().items : itemsOf(dirNode()); l.forEach(i => marked.set(i.path, i)); look(null); settle(); } return;
  }
  if (sheetOf && !(e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) && !e.target.closest?.('.track') && listKey(e)) return;
  if (/^Page(Up|Down)$/.test(e.key) && $('#panel .akte')) { e.preventDefault(); return $('#panel .akte').turn(e.key === 'PageDown' ? 1 : -1); }
  if (e.key === 'Backspace') { e.preventDefault(); return back(); }
  if (e.key === 'F2' && it.length === 1) return void rename(it[0]); if (e.key === 'Delete' && it.length) return void remove(it);
  if (e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
  const a = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
  if (a) { // von knoten zu knoten in die gewünschte richtung
    e.preventDefault(); const from = hover && (hover === cur() || hover.parent === cur()) ? hover : cur(); let best = null, bs = Infinity;
    for (const n of [cur(), ...cur().kids]) { if (n === from) continue; const dx = n.x - from.x, dy = n.y - from.y, al = dx * a[0] + dy * a[1], ac = Math.abs(dx * a[1]) + Math.abs(dy * a[0]); if (al < 4) continue; const s = al + ac * 2; if (s < bs) { bs = s; best = n; } }
    if (best) hoverTo(best); return;
  }
  if (e.key === 'Enter') { let n = hover; if (query && !(n && n.parent === cur())) n = cur().kids[0]; if (!n) return; if (n.type === 'file') { look(n); settle(); } else if (n !== cur()) open(n); return; }
  if (e.key === ' ') { e.preventDefault(); if (hover?.item && hover.parent === cur() && dirNode()) mark(hover); return; }
  if (e.key.length === 1 && !e.altKey && e.key !== ' ') { e.preventDefault(); openFind(e.key); }
});
api.onback(() => { if (!closeAsk) back(); });
window.fpIdle = () => path.length < 2 && !sel && !marked.size && !closeAsk && !stage && !$('#find').value && !document.fullscreenElement; // android: nichts mehr zurückzunehmen, die zurück-taste schickt die app in den hintergrund
api.onchanged(p => { if (!busy && !drag && !closeAsk && dirNode()?.item.path === p) refresh(); });
navigator.windowControlsOverlay?.addEventListener('geometrychange', () => { if (home) frameLines(); });
new ResizeObserver(() => { frameLines(); if (home) { showList(); aim(); showTabs(); } }).observe(cv);

(async () => {
  await document.fonts.load(`600 14px ${FONT}`).catch(() => {});
  const s = await api.settings().catch(() => null) || {}; shorts = s.shortcuts || null; prefs = { hidden: !!s.hidden, theme: ['DUNKEL', 'WIE WINDOWS'].includes(s.theme) ? s.theme : 'HELL', lang: ['DEUTSCH', 'ENGLISH', '日本語'].includes(s.lang) ? s.lang : 'WIE WINDOWS', tone: ['SCOPE', 'BEIDES', 'AUS'].includes(s.tone) ? s.tone : 'RAHMEN', dbl: s.dbl === 'ÖFFNEN' ? s.dbl : 'ABSPIELEN', sfx: ['AUS', 'LEISE'].includes(s.sfx) ? s.sfx : 'NORMAL', tint: !!s.tint, glitch: !!s.glitch, flow: s.flow !== false, hop: s.hop === 'STAPEL' ? s.hop : 'DIREKT', wheel: s.wheel === 'ZOOMEN' ? s.wheel : 'AUTOMATISCH', far: ['KLEIN', 'AUS'].includes(s.far) ? s.far : 'GROSS' }; speak(); for (const l of s.lists || []) asLists.add(l); home = newTree(); home.start = performance.now() + 120; path = [home]; tab = addTab(home); tab.front = true; paint(); hud(); requestAnimationFrame(frame);
  await open(home); cam.z = cam.tz * .72; if (layered()) { setTimeout(() => fetchNet().catch(() => {}), 900); setTimeout(beat, 1200); }
})();
