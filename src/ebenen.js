'use strict';
// Zwei ebenen: vorn liegt HOME mit den eigenen laufwerken, dahinter das netzwerk mit rechnern und freigaben.
// die jeweils andere ebene schimmert blass im hintergrund durch, ein klick darauf taucht hinein.
// dazu der datenstrom unten links: auslastung, datenrate und das ereignisprotokoll des rechners.
const netz = { data: null, at: 0, load: null, home: [], roots: [], sig: '' };
const layered = () => !!api.net; // android kennt nur eine ebene
const inNet = p => layered() && (/^\\\\/.test(p) || netz.roots.some(r => within(p, r)));
function fetchNet() { // höchstens alle 45 s neu, mehrere fragen teilen sich eine antwort
  if (netz.data && performance.now() - netz.at < 45000) return Promise.resolve(netz.data);
  return netz.load ??= api.net().then(d => {
    netz.data = d; netz.at = performance.now(); netz.roots = d.drives.map(x => x.path);
    for (const h of d.hosts) feed('LINK', `${h.name.toUpperCase()}  ${h.ms == null ? 'NO ANSWER' : ms(h.ms)}  SHARES ${h.shares.length}`, h.ms == null ? 3 : 0); return d;
  }).finally(() => { netz.load = null; });
}
const ms = v => num(v, v < 10 ? 1 : 0) + ' MS';
const driveSpec = x => ({ type: 'drive', key: x.path, label: x.letter, item: { name: x.letter, path: x.path, dir: true }, used: x.total ? 1 - x.free / x.total : 0, free: x.free, total: x.total, vol: x.label, net: !!x.net, off: !!x.off });
const shareSpec = s => ({ type: 'dir', key: 'frei' + s.path, label: s.name, item: { name: s.name, path: s.path, dir: true } });
const hostSpec = h => ({ type: 'host', key: '//' + h.name, label: h.name, item: { name: h.name, path: (WIN ? '\\\\' : '//') + h.name, dir: true }, shares: h.shares, ms: h.ms });
const netSpecs = d => [...d.drives.map(driveSpec), ...d.hosts.map(hostSpec)];
function plant(h, specs) { // äste setzen. auch was schon am baum hing, bekommt neue werte
  setKids(h, specs, h.kids.length > 0); for (const s of specs) { const k = h.kids.find(k => k.key === s.key); if (k) { const { type, key, label, item, ...rest } = s; dress(Object.assign(k, rest)); } }
}
async function loadNet(h) {
  const fill = d => {
    if (cur() !== h) return; const specs = netSpecs(d); netz.sig = JSON.stringify(specs); plant(h, specs);
    if (!specs.length) note('Kein Netzlaufwerk und kein Rechner gefunden.');
  };
  if (netz.data) { fill(netz.data); fetchNet().then(d => { if (cur() === h && JSON.stringify(netSpecs(d)) !== netz.sig) { fill(d); stretch(); aim(); hud(); } }).catch(() => {}); return; }
  h.wait = true; try { fill(await fetchNet()); } finally { h.wait = false; }
}

// ---------- eintauchen ----------
let dive = null;
// kurz so tun, als stünde man auf der anderen ebene: rechnen und zeichnen laufen dann mit deren ästen
function beyond(o, fn) {
  const was = [home, path, sel, hover, held, room, sheetOf, leaving], c = { ...cam }, d = [...dying]; ({ home, path } = o); sel = hover = held = sheetOf = leaving = null;
  try { return fn(); } finally { [home, path, sel, hover, held, room, sheetOf, leaving] = was; Object.assign(cam, c); dying.clear(); d.forEach(n => dying.add(n)); }
}
function ready() { // die andere ebene steht bereit, auch wenn in diesem tab noch niemand dort war
  if (!tab) return null; const o = tab.other ||= (h => ({ home: h, path: [h] }))(newTree(!home.net)); if (o.path.length > 1) return o;
  const fill = (specs, sig) => { if (o.sig === sig) return; o.sig = sig; o.view = null; beyond(o, () => { plant(o.home, specs); stretch(); }); far.born = now; };
  if (o.home.net) { if (netz.data) { const s = netSpecs(netz.data); fill(s, JSON.stringify(s)); } }
  else if (!o.home.kids.length && !o.load) o.load = api.home().then(d => { if (tab?.other === o && !o.home.kids.length) fill(homeSpecs(d), 'home'); }).catch(() => {});
  return o;
}
const hopTo = () => prefs.hop === 'STAPEL' ? pileUp() : plunge();
const LONG = 860, ease = v => v * v * (3 - 2 * v);
function leave() { // was auf der alten ebene offen war, wird zugeklappt und ihr stand gemerkt
  cur().keep = null; token++; showNames(null); closeFind(true); marked.clear(); look(null); hover = null; drag = null;
}
async function plunge() { // zur anderen ebene. jeder tab merkt sich, wo er auf beiden stand
  if (!layered() || closeAsk || stage || pile || dive && performance.now() - dive.t0 < LONG + 400) return; chime(home.net ? 'rise' : 'dive'); leave();
  const shot = calm ? null : snapshot(), o = tab.other || {}; dying.clear(); tab.other = { home, path, cam: { ...cam } };
  home = tab.home = o.home || newTree(!home.net); path = tab.path = o.path || [home]; room = 0; if (o.cam) Object.assign(cam, o.cam); far.born = performance.now() + 400;
  dive = calm ? null : { t0: performance.now(), deep: !!home.net, shot }; regrow(); feed('LAYER', home.net ? '01 > 02' : '02 > 01');
  Object.assign(cam, { vx: 0, vy: 0, vz: 0 }); let end;
  if (home.kids.length) { stretch(); aim(); cam.x = cam.tx; cam.y = cam.ty; hud(); end = refresh(); } else { Object.assign(cam, { x: 0, y: 0, tx: 0, ty: 0, tz: .9 }); end = open(home); }
  if (!calm) cam.z = cam.tz * (home.net ? .3 : 1.9); await end;
}
function snapshot() { // das geflecht, wie es gerade dasteht, ohne hintergrund und rahmen
  const c = document.createElement('canvas'), was = g; c.width = cv.width; c.height = cv.height; g = c.getContext('2d'); try { paintTree(c.width, c.height); } finally { g = was; } return c;
}
// der fahrt entlang: k = 0 am anfang, 1 am ziel
const ride = () => dive ? clamp((now - dive.t0) / LONG, 0, 1) : 1;
function flyby(front) { // das alte geflecht zieht beim eintauchen am auge vorbei, beim auftauchen fällt es nach hinten weg
  if (!dive) return; const k = ride(), W = cv.width, H = cv.height; if (dive.deep === front) {
    const s = dive.deep ? 1 + 2.4 * k * k : 1 - .72 * ease(k), a = dive.deep ? (1 - k) ** 1.6 : (1 - k) ** 2.2; if (a > .01) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(dive.shot, W / 2 - W * s / 2, H / 2 - H * s / 2, W * s, H * s); }
  }
  if (front) { // rahmen fliegen vorbei und machen die tiefe sichtbar
    g.setTransform(dpr, 0, 0, dpr, 0, 0); const w = vw(), h = vh();
    for (let i = 0; i < 6; i++) {
      const u = clamp(k * 1.75 - i * .15, 0, 1); if (u <= 0 || u >= 1) continue; const v = dive.deep ? u : 1 - u, s = .06 + 1.25 * v ** 2.4, x = w * s / 2, y = h * s / 2, c = Math.min(26, x * .3), mx = w / 2, my = h / 2;
      g.globalAlpha = Math.sin(Math.PI * u) * (i % 2 ? .3 : .6); g.lineWidth = i % 2 ? 1 : 1.6; g.strokeStyle = i % 2 ? INK : CY; g.beginPath();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(mx + a * (x - c * 3), my + b * y); g.lineTo(mx + a * (x - c), my + b * y); g.lineTo(mx + a * x, my + b * (y - c)); g.lineTo(mx + a * x, my + b * (y - c * 2.4)); } g.stroke();
    }
    g.globalAlpha = 1; if (k >= 1) dive = null;
  }
}

// ---------- die andere ebene im hintergrund ----------
const far = { x: 0, y: 0, hot: 0, over: false, spot: -1, at: 0, cover: 1, born: 0, big: [], seat: -1 };
const SPOTS = [[.86, .7], [.86, .42], [.14, .4], [.7, .8], [.3, .8]], REACH = 88;
// rechtecke der offenen knoten auf dem schirm, damit im hintergrund nichts unter namen stört
function boxesOn(c) { const n = cur(), out = []; for (const k of [n, ...n.kids]) { const b = k === n ? [-40, -40, 60 + n.tw * 1.4, 40] : boxOf(k), x = k === n ? n.ax || 0 : (n.ax || 0) + k.tx, y = k === n ? n.ay || 0 : (n.ay || 0) + k.ty; out.push([(x + b[0] - c.x) * c.z + vw() / 2, (y + b[1] - c.y) * c.z + vh() / 2, (x + b[2] - c.x) * c.z + vw() / 2, (y + b[3] - c.y) * c.z + vh() / 2]); } return out; }
function seat() { // der platz mit den wenigsten knoten darauf. gewechselt wird nur, wenn es sich lohnt
  const all = boxesOn({ x: cam.tx, y: cam.ty, z: cam.tz }), D = !!deck, load = SPOTS.map(([a, b], i) => { const x = a * vw(), y = b * vh(), q = [x - REACH, y - REACH, x + REACH, y + REACH]; return all.filter(r => hits(r, q, 0)).length + i * .2 + (D && i === 0 ? 9 : 0) + (sheetOf ? (i === 2 ? 3 : 0) : 0); });
  const best = load.indexOf(Math.min(...load)); const still = `${cur().key}|${cur().kids.length}|${path.length}|${vw()}|${vh()}|${!!deck}`; if (far.spot < 0 || (far.key !== still && load[best] < load[far.spot] - .5)) far.spot = best; far.key = still; far.cover = load[far.spot] >= 1 ? .4 : 1;
}
// groß: die echten äste der anderen ebene, so zart gezeichnet wie die erfundenen geflechte ringsum
const SEATS = [[.24, .17], [-.24, .17], [.24, -.17], [-.24, -.17], [0, .24], [0, -.24]];
function bigTree() {
  const o = tab?.other; if (!o || !far.big.length) return; const v = far.v, z = v.z * .8, [a, b] = SEATS[far.seat], X = vw() * (.5 + a) - v.x * z - clamp((cam.x - (cur().ax || 0)) * .14, -90, 90), Y = vh() * (.5 + b) - v.y * z - clamp((cam.y - (cur().ay || 0)) * .14, -70, 70);
  if (far.fresh) { far.bx = X; far.by = Y; far.fresh = false; } far.bx += (X - far.bx) * .04; far.by += (Y - far.by) * .04; far.hot += ((far.over ? 1 : 0) - far.hot) * .16;
  const deep = o.home.net, hot = far.hot, A = (dive ? clamp(ride() * 2 - 1, 0, 1) : 1) * (1 - pileK); if (A < .01) return; const age = calm ? 99 : (now - far.born) / 1000, dark = DEEP > 1, col = hot > .4 ? '#1cb4c2' : `rgb(${GHOST})`, thin = (dark ? .2 : .15) + .48 * hot, thick = (dark ? .34 : .27) + .58 * hot;
  const cx = vw() / 2, cy = vh() / 2, at = n => [far.bx + n.x * z, far.by + n.y * z]; g.save(); g.lineWidth = hot > .4 ? 1.1 : .8; g.strokeStyle = g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = 'center';
  far.big.forEach((n, i) => {
    const f = clamp(age * 1.5 - Math.min(i, 40) * .03 - Math.min(3, n.wait) * .4, 0, 1), k = f * (2 - f); if (!k) return; const [x, y] = at(n), p = n.p, c = n.c = (n.c ?? n.t) + (n.t - (n.c ?? n.t)) * .07;
    if (p) { const [px, py] = at(p), ex = px + (x - px) * k, ey = py + (y - py) * k, m = Math.hypot(x - px, y - py) || 1, r0 = (p.r + 4) / m, r1 = (n.r + 2) / m; g.globalAlpha = A * thin; g.beginPath();
      if (deep && !n.long) { const dx = x - px, dy = y - py, e = Math.sign(dx) * Math.max(0, Math.abs(dx) - Math.abs(dy)); if (Math.abs(e) > 16) { g.moveTo(px + Math.sign(dx) * (p.r + 4), py); g.lineTo(px + e * k, py); const q = 1 - (n.r + 2) / (Math.hypot(dx - e, dy) || 1); if (k > .5) g.lineTo(px + e + (dx - e) * q * (k * 2 - 1), py + dy * q * (k * 2 - 1)); } else { g.moveTo(px + dx * r0, py + dy * r0); g.lineTo(ex - dx * r1, ey - dy * r1); } }
      else { g.moveTo(px + (x - px) * r0, py + (y - py) * r0); g.lineTo(ex - (x - px) * r1 * k, ey - (y - py) * r1 * k); } g.stroke(); }
    const w = clamp(k * 3 - 2, 0, 1); if (!w) return; g.globalAlpha = A * thick * w * c * (n.off ? .5 : 1); g.beginPath();
    if (n.kind === 'host') { hexa(x, y, n.r); g.stroke(); g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); } else if (n.kind === 'drive') { g.arc(x, y, n.r, 0, 7); g.stroke(); if (n.used) { g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, n.r - 3.5, -Math.PI / 2, -Math.PI / 2 + n.used * Math.PI * 2 * w); g.stroke(); g.lineWidth = hot > .4 ? 1.1 : .8; } }
    else if (n.kind === 'hub') { g.arc(x, y, n.r, 0, 7); g.moveTo(x + n.r - 5, y); g.arc(x, y, n.r - 5, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, n.r * .34, 0, 7); g.fill(); } else { g.arc(x, y, 2.6, 0, 7); g.fill(); }
    if (n.kind === 'drive') { g.font = `italic 700 ${Math.round(n.r * .9)}px ${FONT}`; g.fillText(n.text, x - .5, y + 1); } else if (n.kind === 'host' || (n.kind === 'dir' && hot > .02)) { if (n.kind === 'dir') g.globalAlpha *= hot; g.font = `600 11px ${FONT}`; g.textAlign = n.flip ? 'right' : 'left'; g.fillText(n.text, x + (n.flip ? -1 : 1) * (n.r + 7), y + .5); g.textAlign = 'center'; }
  });
  const [hx, hy] = at(far.hub), name = o.path.length > 1 ? '  /  ' + short(say(o.path.at(-1)).toUpperCase(), 22) : ''; g.globalAlpha = A * Math.min(1, thick * 1.5) * clamp(age * 1.5, 0, 1); g.font = `700 12px ${FONT}`; g.fillText((deep ? '02  ' : '01  ') + T(deep ? 'NETZWERK' : 'LOKAL') + name, hx, hy + 34);
  if (hot > .05) { g.globalAlpha = A * hot * .5; g.drawImage(GLOW, hx - 80, hy - 80, 160, 160); }
  if (!calm && age > 2) { const l = far.big.filter(n => n.p && !n.off), f = now / 1500, n = l[Math.floor(f) % (l.length || 1)]; if (n) { const [x, y] = at(n), [px, py] = at(n.p), u = f % 1, e = deep ? 1 - u : u; g.globalAlpha = A * .6 * Math.sin(Math.PI * u); if (deep) { const dx = x - px, dy = y - py, q = Math.sign(dx) * Math.max(0, Math.abs(dx) - Math.abs(dy)), s = Math.abs(q) / (Math.abs(q) + Math.hypot(dx - q, dy) || 1); e < s ? spark(px + q * e / s, py, 1.6) : spark(px + q + (dx - q) * (e - s) / (1 - s || 1), py + dy * (e - s) / (1 - s || 1), 1.6); } else spark(px + (x - px) * e, py + (y - py) * e, 1.6); } }
  if (deep && !netz.data) { g.globalAlpha = A * thick; g.strokeStyle = col; g.beginPath(); g.arc(hx, hy, 24, now / 300, now / 300 + 1.7); g.stroke(); }
  far.x = hx; far.y = hy; g.restore(); g.globalAlpha = 1;
}
// die ecke unten links, durch die der datenstrom läuft
const flowZone = () => { if (prefs.flow === false) return null; const base = vh() - 60 - (bar() - 34); return [0, base - Math.floor(clamp(vh() * .36, 120, 330) / 14) * 14 - 62, 30 + clamp(vw() * .25, 250, 460), vh()]; };
function seatBig() { // knoten einsammeln und den versatz suchen, bei dem sich die beiden bäume am wenigsten stören
  const o = ready(); if (!o) return; const end = o.path.at(-1), v = o.view ||= beyond(o, () => { stretch(); return view(0); }), z = v.z * .8, list = [], mk = (n, p, d) => { const kind = n === end ? 'hub' : d === 0 ? 'dir' : n.type === 'drive' || n.type === 'host' ? n.type : 'dir', q = { key: n.key, x: n.open && d ? n.ax || 0 : (p ? p.x : 0) + n.tx, y: n.open && d ? n.ay || 0 : (p ? p.y : 0) + n.ty, p, d, kind, r: kind === 'hub' ? 15 : kind === 'drive' ? 17 : kind === 'host' ? 9 : 4, text: n.type === 'drive' ? n.label[0] : short(n.type === 'file' ? n.label : say(n).toUpperCase(), 22), flip: n.flip, off: n.off || (n.type === 'host' && n.ms == null), used: n.used, long: d > 1 }; list.push(q); return q; };
  let p = mk(o.home, null, 0), hub = p; o.path.forEach((n, d) => { const go = o.path[d + 1]; let next = null; n.kids.filter((k, i) => k === go || (d >= o.path.length - 2 && i < 60)).forEach(k => { const q = mk(k, p, d + 1); if (k === go) next = q; }); if (next) hub = p = next; }); // in der tiefe nur der weg, voll verzweigt der offene ordner
  const old = new Map(far.big.map(n => [n.key, n.c])); const all = boxesOn({ x: cam.tx, y: cam.ty, z: cam.tz }), box = (n, [a, b], names) => { const x = vw() * (.5 + a) + (n.x - v.x) * z, y = vh() * (.5 + b) + (n.y - v.y) * z, w = n.kind === 'drive' ? n.r : n.kind === 'hub' ? 46 : n.kind === 'host' || names ? 14 + n.text.length * 7 : n.r; return n.flip ? [x - w, y - n.r - 4, x + n.r, y + n.r + 4] : [x - (n.kind === 'hub' ? 46 : n.r), y - n.r - 4, x + w, y + n.r + (n.kind === 'hub' ? 28 : 4)]; };
  const zone = flowZone(), still = `${cur().key}|${cur().kids.length}|${path.length}|${vw()}|${vh()}|${o.path.length}|${list.length}`; // beim verschieben und zoomen bleibt der baum, wo er ist
  const load = far.key === still && far.of === o && far.seat >= 0 ? null : SEATS.map((s, i) => list.reduce((c, n) => { const b = box(n, s), t = b[0] < 10 || b[2] > vw() - 10 || b[1] < 70 || b[3] > vh() - 50; return c + (zone && hits(zone, b, 0) ? (n.kind === 'hub' ? 9 : .5) : 0) + (all.some(q => hits(q, b, 0)) ? (n.kind === 'hub' ? 9 : 1) : 0) + (t ? (n.kind === 'hub' ? 12 : .6) : 0); }, 0) + i * .1);
  if (load) { const best = load.indexOf(Math.min(...load)), at = far.seat >= 0 && box(hub, SEATS[far.seat]); if (far.seat < 0 || far.of !== o || (all.some(q => hits(q, at, 0)) && load[best] < load[far.seat] - 6)) far.seat = best; far.key = still; } far.fresh ||= far.of !== o; far.of = o; far.v = v;
  for (const n of list) { n.t = zone && hits(zone, box(n, SEATS[far.seat], true), 4) ? .12 : all.some(q => hits(q, box(n, SEATS[far.seat]), 2)) ? .22 : 1; n.c = old.get(n.key); n.wait = Math.abs(n.d - hub.d); } far.big = list; far.hub = hub;
}
function farTree() {
  if (!layered() || !home || prefs.far === 'AUS') return;
  if (prefs.far !== 'KLEIN') { if (now - far.at > 350) { far.at = now; seatBig(); } return bigTree(); } if (far.spot < 0 || now - far.at > 350) { far.at = now; const first = far.spot < 0 || far.of; far.of = null; seat(); if (first) { far.x = SPOTS[far.spot][0] * vw(); far.y = SPOTS[far.spot][1] * vh(); } }
  const [a, b] = SPOTS[far.spot], X = a * vw() - clamp((cam.x - (cur().ax || 0)) * .05, -30, 30), Y = b * vh() - clamp((cam.y - (cur().ay || 0)) * .05, -24, 24); far.x += (X - far.x) * .05; far.y += (Y - far.y) * .05; far.hot += ((far.over ? 1 : 0) - far.hot) * .16; far.vis = (far.vis ?? 0) + ((far.over ? 1 : far.cover) - (far.vis ?? 0)) * .08;
  const deep = !home.net, list = deep ? (netz.data ? [...netz.data.drives.map(d => [d.letter[0], 0, d.off]), ...netz.data.hosts.map(h => [h.name.toUpperCase(), 1, h.ms == null])] : []) : netz.home.map(d => [d.letter[0], 0]), n = Math.min(12, list.length), { x, y, hot } = far, k = (dive ? clamp(ride() * 2 - 1, 0, 1) : 1) * (1 - pileK), A = far.vis * k * (.46 + .54 * hot);
  if (A < .01) return; const line = hot > .4 ? '#1cb4c2' : MAIN, s = .94 + .1 * hot; g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 1; g.strokeStyle = line; g.fillStyle = line; g.globalAlpha = A; g.textBaseline = 'middle'; g.textAlign = 'center';
  if (hot > .05) { g.globalAlpha = A * hot * .5; g.drawImage(GLOW, -70, -70, 140, 140); g.globalAlpha = A; }
  const ends = []; g.beginPath();
  for (let i = 0; i < n; i++) { const w = -Math.PI / 2 + (i + .5) * Math.PI * 2 / n, r = list[i][1] ? 66 : 58, ex = Math.cos(w) * r, ey = Math.sin(w) * r * .82; ends.push([ex, ey]); const c = Math.cos(w), t = Math.sin(w) * .82, l = Math.hypot(c, t); g.moveTo(c / l * 13, t / l * 13); if (deep) { const e = Math.sign(ex) * Math.max(0, Math.abs(ex) - Math.abs(ey)); g.lineTo(Math.abs(e) > 13 ? e : c / l * 13, Math.abs(e) > 13 ? 0 : t / l * 13); } const m = Math.hypot(ex, ey); g.lineTo(ex * (1 - 10 / m), ey * (1 - 10 / m)); } g.stroke(); // das netz verzweigt sich eckig wie leiterbahnen
  g.beginPath(); g.arc(0, 0, 9, 0, 7); g.moveTo(13, 0); g.arc(0, 0, 13, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill();
  if (deep && !netz.data) { g.beginPath(); g.arc(0, 0, 20, now / 300, now / 300 + 1.7); g.stroke(); }
  for (let i = 0; i < n; i++) { const [t, host, off] = list[i], [ex, ey] = ends[i]; g.globalAlpha = A * (off ? .45 : 1); if (host) { hexa(ex, ey, 8); g.stroke(); g.beginPath(); g.arc(ex, ey, 2.4, 0, 7); g.fill(); g.font = `600 9px ${FONT}`; g.fillText(short(t, 14), ex, ey + (ey < 0 ? -15 : 16)); } else { g.beginPath(); g.arc(ex, ey, 9.5, 0, 7); g.stroke(); g.font = `italic 700 10px ${FONT}`; g.fillText(t, ex - .5, ey + .5); } }
  if (n && !calm) { const f = now / 1100, i = Math.floor(f) % n, v = f % 1; g.globalAlpha = A; spark(ends[i][0] * (.25 + .6 * (deep ? v : 1 - v)), ends[i][1] * (.25 + .6 * (deep ? v : 1 - v)), 1.5); }
  g.globalAlpha = A; g.fillStyle = line; g.font = `700 11px ${FONT}`; g.fillText((deep ? '02  ' : '01  ') + T(deep ? 'NETZWERK' : 'LOKAL'), 0, 84); g.restore(); g.globalAlpha = 1;
}
const atFar = (mx, my) => layered() && !dive && !pile && prefs.far !== 'AUS' && (prefs.far === 'KLEIN' ? far.spot >= 0 : far.big.length > 0) && Math.hypot(mx - far.x, my - far.y) < (prefs.far === 'KLEIN' ? REACH : 46);
function overFar(on) { if (far.over === on) return; far.over = on; cv.title = on ? T('Ebene wechseln (Strg+E)') : ''; }
function hexa(x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
function showLayer() { // schalter unter den anzeigen
  const b = $('#ebene'); b.hidden = !layered(); if (b.hidden) return; const d = !!home.net, name = T(d ? 'NETZWERK' : 'LOKAL'); b.classList.toggle('tief', d); b.querySelector('small').textContent = `${T('EBENE')} 0${d ? 2 : 1}`; const t = b.querySelector('b'); if (b.name === name) return; const first = !b.name; b.name = name; if (calm || first) t.textContent = name; else decode(t, name, () => { t.textContent = b.name; });
}

// ---------- ebenenstapel ----------
// wie die app-übersicht am handy, nur senkrecht: beide ebenen kippen als glasplatten in den raum, oben LOKAL, darunter NETZWERK
let pile = null, pileK = 0; const TILT = 54, DEPTH = 1700;
function sheetOn() { // eine offene liste gehört mit aufs bild
  const n = cur(); if (!isList(n) || !n.rows) return; const [sx, sy] = [((n.ax || 0) - cam.x) * cam.z + vw() / 2, ((n.ay || 0) - cam.y) * cam.z + vh() / 2], w = listW(n), rows = Math.min(n.rows.length, Math.floor((vh() - 204) / ROW)), h = rows * ROW + 64, x = sheetX(n, sx, cam.z, w), y = clamp(sy - h / 2, 62, Math.max(62, vh() - 58 - h));
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = .12; g.fillStyle = INK; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.fillRect(x, y, w, 3); g.textBaseline = 'middle'; g.textAlign = 'left';
  for (let i = 0; i < rows; i++) { const it = n.rows[i], b = y + 44 + i * ROW; g.beginPath(); g.arc(x + 25, b, it.dir ? 5 : 2, 0, 7); g.fill(); g.font = `${it.dir ? 700 : 500} 13px ${FONT}`; g.fillText(short(it.name, Math.floor((w - 260) / 7)), x + 38, b); }
}
function portrait(o, c, live, q = 1) { // das bild einer ebene. die sichtbare bleibt, wie sie steht, die andere wird fertig ausgewachsen gezeigt
  c.width = Math.round(cv.width * q); c.height = Math.round(cv.height * q); const was = g, full = dpr; g = c.getContext('2d'); dpr *= q;
  try { beyond(o, () => {
    if (!live) { stretch(); turn(view(0), 0); Object.assign(cam, { x: cam.tx, y: cam.ty, z: cam.tz }); for (const n of [home, ...path.flatMap(p => p.kids)]) { n.dead = false; n.start = -1e9; step(n, 10); } }
    paintTree(c.width, c.height); sheetOn();
  }); } finally { g = was; dpr = full; }
}
// plätze von oben nach unten: jede ebene mit ihren tabs darunter. je mehr es sind, desto kleiner und dichter liegen sie
function berths(rows) { // rows: für jede platte, ob sie zur unteren ebene gehört
  const H = vh(), subs = rows.length - 2; let s = Math.min(Math.max(.52, Math.min(.66, 1.05 * H / vw())), (.76 - 42 * subs / H) / 1.12), gap = 42; if (s < .42) { s = .42; gap = Math.min(42, (.76 - 1.12 * s) * H / subs); }
  let y = 0; const l = rows.map((d, i) => (y += !i ? 0 : d !== rows[i - 1] ? .56 * s * H : gap)), mid = l.at(-1) / 2; return l.map(v => Object.assign([0, v - mid - H * .015, -60, s], { gap }));
}
const pose = ([x, y, z, s], t = TILT) => `translate3d(${x}px,${y}px,${z}px) rotateX(${t}deg) scale(${s})`;
function corner([x, y, z, s], a, b) { // wo die ecke einer gekippten platte auf dem schirm liegt
  const r = TILT * Math.PI / 180, X = a * vw() / 2 * s + x, v = b * vh() / 2 * s, f = DEPTH / (DEPTH - (v * Math.sin(r) + z)); return [vw() / 2 + X * f, vh() / 2 + (v * Math.cos(r) + y) * f];
}
function pileUp() {
  if (!layered() || closeAsk || stage || dive && performance.now() - dive.t0 < LONG + 400) return; if (pile) return pile.pick(null); const o = ready(), box = $('#stapel'), W = vw(), H = vh(), here = !!home.net, NS = 'http://www.w3.org/2000/svg'; if (!o) return; chime('stack'); showNames(null); hover = null; drag = null; overFar(false);
  const time = d => calm ? 1 : d, me = { at: here, done: false }; pile = me; box.replaceChildren(); box.hidden = false; box.onclick = e => { if (e.target === box) me.pick(null); }; $('#screen').classList.add('stapelt'); anim(box, [{ backgroundColor: 'transparent' }, {}], { duration: 420 });
  const make = (deep, t, world, own) => { // own: der tab, in dem man gerade ist. er ist auf beiden ebenen zu sehen, die anderen nur auf ihrer
    const live = own && deep === here, b = el('button', 'platte' + (live ? ' hier' : '') + (own ? '' : ' unter')), s = document.createElementNS(NS, 'svg'), c = el('canvas'); Object.assign(b, { deep, t, own, live }); b.setAttribute('aria-label', T(deep ? 'NETZWERK' : 'LOKAL') + (own ? '' : ', ' + T('TAB {0}', tabs.indexOf(t) + 1))); s.setAttribute('viewBox', `0 0 ${W} ${H}`); let grid = '';
    for (let x = 80; x < W; x += 80) grid += `M${x} 0V${H}`; for (let y = 80; y < H; y += 80) grid += `M0 ${y}H${W}`; const k = 34;
    s.innerHTML = `<path class="glas" d="M${k} 0H${W - k}L${W} ${k}V${H - k}L${W - k} ${H}H${k}L0 ${H - k}V${k}Z"/><path class="raster" d="${grid}"/><path class="kante" d="M${k} 0H${W - k}L${W} ${k}V${H - k}L${W - k} ${H}H${k}L0 ${H - k}V${k}Z"/><path class="ecke" d="M${k + 120} 8H${k + 4}L8 ${k + 4}V${k + 90}M${W - k - 120} ${H - 8}H${W - k - 4}L${W - 8} ${H - k - 4}V${H - k - 90}"/>`;
    b.append(s, c); b.world = world; b.paint = q => portrait(world, c, live, q); if (own) b.paint(); b.onclick = () => me.pick(b); b.onpointerenter = () => me.aim(b); return b;
  };
  const mine = { home, path }, level = deep => [make(deep, tab, deep === here ? mine : o, true), ...tabs.filter(t => t !== tab && !!t.home.net === deep).map(t => make(deep, t, { home: t.home, path: t.path }, false))];
  const up = level(false), down = level(true), both = [...up, ...down], first = both.find(b => b.live), other = both.find(b => b.own && !b.live); berths(both.map(b => b.deep)).forEach((p, i) => (both[i].p = p));
  const top = up.at(-1), low = down[0], posts = document.createElementNS(NS, 'svg'), tags = el('div', 'schilder'); posts.setAttribute('class', 'pfosten');
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = corner(top.p, a * .97, b), q = corner(low.p, a * .97, b), l = document.createElementNS(NS, 'path'); l.setAttribute('d', `M${p}L${q}`); l.setAttribute('pathLength', 1); posts.append(l); }
  const label = b => { const { deep, world } = b, at = corner(b.p, -1, b.own ? -.1 : .86), t = el('button', 'schild' + (b.own ? '' : ' klein')), w = world.path.length > 1 ? world.path.slice(1).map(n => say(n).toUpperCase()).join(' / ') : T('{0} ÄSTE', world.home.kids.length);
    if (!b.own) { t.append(el('small', '', T('TAB {0}', tabs.indexOf(b.t) + 1)), el('b', '', short(world.path.length > 1 ? say(world.path.at(-1)).toUpperCase() : deep ? T('NETZWERK') : 'HOME', 20))); if (b.p.gap < 17) t.classList.add('eng'); }
    else t.append(el('small', '', `${T('EBENE')} 0${deep ? 2 : 1}`), el('b', '', T(deep ? 'NETZWERK' : 'LOKAL')), el('i', '', short(w, 34)));
    if (b.live) t.append(el('u', '', T('HIER'))); t.tabIndex = -1; t.style.right = W - at[0] + 26 + 'px'; t.style.top = at[1] - (b.own ? 34 : 9) + 'px'; if (b.own && at[0] < 190) { t.style.right = 'auto'; t.style.left = '22px'; t.style.top = corner(b.p, -1, -1)[1] - 6 + 'px'; } t.onclick = () => me.pick(b); t.onpointerenter = () => me.aim(b); b.tag = t; return t; };
  tags.append(...both.map(label)); box.classList.toggle('mehr', both.length > 2); box.append(...down.slice().reverse(), posts, ...up.slice().reverse(), tags); const ease = 'cubic-bezier(.2,.9,.25,1)';
  for (const b of both) { const mine = b.live, y = b.deep ? H * .9 : -H * .9, from = b.deep === here && !mine ? { transform: pose([0, first.p[1], -60, b.p[3]]), opacity: 0 } : mine ? { transform: pose([0, 0, 0, 1], 0) } : { transform: pose([0, y, -200, .8], TILT + 14), opacity: 0 }; b.style.transform = pose(b.p); b.animate([from, { transform: pose(b.p), opacity: 1 }], { duration: time(b.own ? 620 : 420), delay: time(b.own ? 0 : 260), fill: 'backwards', easing: ease }); if (mine) b.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: time(420) }); }
  tags.animate([{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { duration: time(320), delay: time(300), fill: 'backwards', easing: ease }); for (const l of posts.children) l.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: time(420), delay: time(420), fill: 'backwards', easing: 'ease-out' });
  let turnOf = 0; const rest = both.filter(b => !b.own), next = () => { if (pile !== me || me.done || !rest[turnOf]) return; rest[turnOf++].paint(.6); setTimeout(next, 30); }; setTimeout(next, time(120)); // die bilder der übrigen tabs entstehen nacheinander, damit das kippen flüssig bleibt
  me.aim = d => { if (me.done) return; if (d !== me.at) chime('plate', both.indexOf(d)); me.at = d; const i = both.indexOf(d); both.forEach((b, j) => { b.classList.toggle('ziel', b === d); b.tag.classList.toggle('ziel', b === d); b.classList.toggle('luft', j < i && b.deep === d.deep); }); }; me.aim(first); first.focus({ preventScroll: true }); // was über der gewählten platte liegt, wird durchsichtig
  me.step = n => me.aim(both[clamp(both.indexOf(me.at) + n, 0, both.length - 1)]); me.other = () => me.pick(other);
  me.close = () => { if (pile !== me) return; pile = null; $('#screen').classList.remove('stapelt'); box.hidden = true; box.replaceChildren(); cv.focus({ preventScroll: true }); };
  me.pick = async d => { // die gewählte platte richtet sich auf und kommt nach vorn, die andere sinkt weg
    if (me.done) return; me.aim(d ??= first); chime(d === first ? 'sink' : 'land'); if (!d.own) d.paint(); me.done = true; tags.style.opacity = posts.style.opacity = 0; anim(box, [{}, { backgroundColor: 'transparent' }], { duration: 460, fill: 'forwards' }); const f = d, at = both.indexOf(d), t = time(480);
    f.style.zIndex = 2; both.forEach((r, i) => { if (r === f) return; const down = i > at; r.animate([{ transform: pose(r.p) }, { transform: pose([0, down ? vh() * .75 : -vh() * .8, down ? -500 : 200, .6], TILT + 8), opacity: 0 }], { duration: t, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' }); }); f.firstChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t, easing: 'ease-in', fill: 'forwards' });
    await f.animate([{ transform: pose(f.p) }, { transform: pose([0, 0, 0, 1], 0) }], { duration: t, easing: 'cubic-bezier(.45,0,.15,1)', fill: 'forwards' }).finished.catch(() => {}); if (pile !== me) return;
    if (d === first) return me.close(); const end = d.own ? cross(o) : goTab(d.t, true); await new Promise(r => requestAnimationFrame(() => { me.down = true; requestAnimationFrame(r); })); me.close(); await end; // down: im bild, in dem die platte verschwindet, liegt das geflecht schon darunter
  };
  fetchNet().then(() => { if (pile !== me || me.done || here) return; const n = o.home.kids.length; ready(); if (o.home.kids.length !== n) { other.paint(); if (o.path.length < 2) other.tag.querySelector('i').textContent = T('{0} ÄSTE', o.home.kids.length); } }).catch(x => note(x.message));
}
async function cross(o) { // ohne flug: die platte hat die andere ebene schon an ihren platz gebracht
  leave(); dying.clear(); tab.other = { home, path, cam: { ...cam } }; home = tab.home = o.home; path = tab.path = o.path; room = 0; dive = null; far.born = performance.now() + 200; feed('LAYER', home.net ? '01 > 02' : '02 > 01'); Object.assign(cam, { vx: 0, vy: 0, vz: 0 });
  if (!home.kids.length && path.length < 2) { Object.assign(cam, { x: 0, y: 0, tx: 0, ty: 0, tz: .9, z: .5 }); return open(home); }
  stretch(); aim(); Object.assign(cam, { x: cam.tx, y: cam.ty, z: cam.tz }); hud(); return refresh();
}
function pileKey(e) { // pfeile wählen, enter bestätigt, esc bleibt. noch einmal strg+e springt gleich zur anderen
  const k = e.key; if (['Control', 'Shift', 'Alt', 'Meta'].includes(k)) return; e.preventDefault(); if (k === 'Escape' || k === 'Backspace') return pile.pick(null); if (k === 'ArrowUp' || k === 'ArrowDown') return pile.step(k === 'ArrowDown' ? 1 : -1); if (k === 'Enter' || k === ' ') return pile.pick(pile.at); if (e.ctrlKey && k.toLowerCase() === 'e') return pile.other();
}
addEventListener('resize', () => pile?.close());

// ---------- datenstrom ----------
// echte werte, keine attrappe. die kürzel sind in allen sprachen gleich
const flow = { rows: [], wait: [], last: 0, slide: 0, cpu: [], rx: [], p: null, turn: 0, tick: 0, cover: [] };
const rate = v => v < 1024 ? '0 KB/S' : size(v).toUpperCase() + '/S', day = t => new Date(t || Date.now()).toLocaleTimeString('de-DE', { hour12: false });
function feed(tag, text, level = 0, t) { if (!layered() || prefs.flow === false) return; flow.wait.push({ tag, text, level, t: day(t) }); if (flow.wait.length > 30) flow.wait.splice(0, flow.wait.length - 30); }
function vitals() { // läuft sonst nichts durch, meldet sich reihum ein teil des rechners
  const p = flow.p, d = netz.data; if (!p) return; const drives = [...netz.home, ...(d?.drives || []).filter(x => !x.off)], up = Math.floor(p.up / 60);
  const l = [() => feed('CPU', `${num(p.cpu * 100, 0)} %  ${'|'.repeat(Math.round(p.cpu * 20)).padEnd(20, '.')}`), () => feed('RAM', `${size(p.used)} / ${size(p.total)}  ${num(p.used / p.total * 100, 0)} %`), () => feed('NET', `RX ${rate(p.rx)}  TX ${rate(p.tx)}`),
    ...drives.map(x => () => feed('DISK', `${x.letter}  ${size(x.free)} FREE  ${num((1 - x.free / x.total) * 100, 0)} % USED`)), ...(d?.links || []).map(x => () => feed('LINK', `${x.kind.toUpperCase()}  ${num(x.speed / 1e9, 1)} GBIT/S`)), ...(d?.hosts || []).filter(h => h.ms != null).map(h => () => feed('PING', `${h.name.toUpperCase()}  ${ms(h.ms)}`)), () => feed('TIME', `UP ${Math.floor(up / 60)} H ${up % 60} MIN`)];
  l[flow.turn++ % l.length]();
}
async function beat() {
  if (!document.hidden && prefs.flow !== false && !stage) try {
    const p = flow.p = await api.pulse(); for (const [k, v] of [['cpu', p.cpu], ['rx', p.rx + p.tx]]) { flow[k].push(v); if (flow[k].length > 60) flow[k].shift(); }
    if (flow.tick % 10 === 0) for (const e of await api.events()) feed(e.from.toUpperCase().slice(0, 28) + (e.id ? ' ' + e.id : ''), e.text, e.level, e.t); if (!flow.wait.length && flow.tick % 2) vitals(); flow.tick++;
  } catch {}
  setTimeout(beat, 3000);
}
function stream() {
  if (!layered() || prefs.flow === false || !flow.p) return; const W = clamp(vw() * .25, 250, 460), x = 26, base = vh() - 60 - (bar() - 34), n = Math.floor(clamp(vh() * .36, 120, 330) / 14), dark = DEEP > 1;
  if (flow.wait.length && now - flow.last > (flow.wait.length > 14 ? 260 : 620)) { const r = flow.wait.shift(); g.font = `500 10.5px ${FONT}`; let s = `${r.t}  ${r.tag}  ${r.text}`; if (g.measureText(s).width > W) { let a = 0, b = s.length; while (a < b - 1) { const m = (a + b) >> 1; g.measureText(s.slice(0, m) + ' …').width > W ? b = m : a = m; } s = s.slice(0, a) + ' …'; } flow.rows.push({ s, level: r.level, born: now }); if (flow.rows.length > 30) flow.rows.shift(); flow.last = now; }
  const all = boxesOn(cam).filter(b => b[0] < x + W && b[3] > base - n * 14 - 60), free = (i, y0, y1) => { const t = all.some(b => b[1] < y1 && b[3] > y0) ? .3 : 1; return flow.cover[i] = (flow.cover[i] ?? t) + (t - (flow.cover[i] ?? t)) * .1; }, A = (dark ? .5 : .46) * (1 - pileK) * (dive ? Math.abs(ride() * 2 - 1) : 1);
  g.textAlign = 'left'; g.textBaseline = 'middle'; const { p } = flow, rx = Math.max(125000, ...flow.rx);
  [['CPU', flow.cpu, 1, num(p.cpu * 100, 0) + ' %'], ['RAM', null, p.used / p.total, `${size(p.used)} / ${size(p.total)}`], ['NET', flow.rx, rx, `↓ ${rate(p.rx)}  ↑ ${rate(p.tx)}`]].forEach(([t, l, top, v], i) => {
    const y = base - (2 - i) * 17, a = A * free(99 + i, y - 8, y + 8); g.globalAlpha = a; g.fillStyle = INK; g.font = `700 10.5px ${FONT}`; g.fillText(t, x, y); g.font = `500 10.5px ${FONT}`; g.fillText(v, x + 160, y);
    if (l) { g.globalAlpha = a * .4; g.fillRect(x + 30, y + 5, 120, 1); g.globalAlpha = a; g.strokeStyle = '#1cb4c2'; g.lineWidth = 1.1; g.beginPath(); l.forEach((q, j) => g.lineTo(x + 30 + 120 * (j + 60 - l.length) / 59, y + 5 - 11 * clamp(q / top, 0, 1))); g.stroke(); }
    else { for (let j = 0; j < 30; j++) { g.globalAlpha = a * (j / 30 < top ? 1 : .28); g.fillStyle = j / 30 < top ? '#1cb4c2' : INK; g.fillRect(x + 30 + j * 4, y - 3, 2.4, 7); } }
  });
  const rows = flow.rows, up = calm ? 0 : 14 * (1 - expo((now - flow.last) / 420)); g.font = `500 10.5px ${FONT}`;
  for (let i = 0; i < Math.min(n, rows.length); i++) { const r = rows[rows.length - 1 - i], y = base - 58 - i * 14 + up, a = A * free(i, y - 7, y + 7) * clamp((n - i) / (n * .6), 0, 1); if (a < .01) continue; const s = calm ? r.s : r.s.slice(0, Math.floor((now - r.born) / 7)), bad = r.level > 0 && r.level < 4; g.globalAlpha = Math.min(1, bad ? a * 1.5 : a); g.fillStyle = bad ? (r.level < 3 ? '#cf5b4e' : '#1597a4') : INK; g.fillText(s, x, y); if (s.length < r.s.length) { g.fillStyle = CY; g.fillRect(x + g.measureText(s).width + 2, y - 5, 5, 9); } }
  g.globalAlpha = 1;
}
