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
async function loadNet(h) {
  const fill = d => {
    if (cur() !== h) return; const specs = [...d.drives.map(driveSpec), ...d.hosts.map(hostSpec)]; netz.sig = JSON.stringify(specs); setKids(h, specs, h.kids.length > 0);
    for (const s of specs) { const k = h.kids.find(k => k.key === s.key); if (k) { const { type, key, label, item, ...rest } = s; dress(Object.assign(k, rest)); } } // auch was schon am ast hing, bekommt neue werte
    if (!specs.length) note('Kein Netzlaufwerk und kein Rechner gefunden.');
  };
  if (netz.data) { fill(netz.data); fetchNet().then(d => { if (cur() === h && JSON.stringify([...d.drives.map(driveSpec), ...d.hosts.map(hostSpec)]) !== netz.sig) { fill(d); stretch(); aim(); hud(); } }).catch(() => {}); return; }
  h.wait = true; try { fill(await fetchNet()); } finally { h.wait = false; }
}

// ---------- eintauchen ----------
let dive = null;
const LONG = 860, ease = v => v * v * (3 - 2 * v);
async function plunge() { // zur anderen ebene. jeder tab merkt sich, wo er auf beiden stand
  if (!layered() || closeAsk || stage || dive && performance.now() - dive.t0 < LONG + 400) return; cur().keep = null; token++; showNames(null); closeFind(true); marked.clear(); look(null); hover = null; drag = null;
  const shot = calm ? null : snapshot(), o = tab.other || {}; dying.clear(); tab.other = { home, path, cam: { ...cam } };
  home = tab.home = o.home || newTree(!home.net); path = tab.path = o.path || [home]; room = 0; if (o.cam) Object.assign(cam, o.cam);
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
const far = { x: 0, y: 0, hot: 0, over: false, spot: -1, at: 0, cover: 1 };
const SPOTS = [[.86, .7], [.86, .42], [.14, .4], [.7, .8], [.3, .8]], REACH = 88;
// rechtecke der offenen knoten auf dem schirm, damit im hintergrund nichts unter namen stört
function boxesOn(c) { const n = cur(), out = []; for (const k of [n, ...n.kids]) { const b = k === n ? [-40, -40, 60 + n.tw * 1.4, 40] : boxOf(k), x = k === n ? n.ax || 0 : (n.ax || 0) + k.tx, y = k === n ? n.ay || 0 : (n.ay || 0) + k.ty; out.push([(x + b[0] - c.x) * c.z + vw() / 2, (y + b[1] - c.y) * c.z + vh() / 2, (x + b[2] - c.x) * c.z + vw() / 2, (y + b[3] - c.y) * c.z + vh() / 2]); } return out; }
function seat() { // der platz mit den wenigsten knoten darauf. gewechselt wird nur, wenn es sich lohnt
  const all = boxesOn({ x: cam.tx, y: cam.ty, z: cam.tz }), D = !!deck, load = SPOTS.map(([a, b], i) => { const x = a * vw(), y = b * vh(), q = [x - REACH, y - REACH, x + REACH, y + REACH]; return all.filter(r => hits(r, q, 0)).length + i * .2 + (D && i === 0 ? 9 : 0) + (sheetOf ? (i === 2 ? 3 : 0) : 0); });
  const best = load.indexOf(Math.min(...load)); if (far.spot < 0 || load[best] < load[far.spot] - .5) far.spot = best; far.cover = load[far.spot] >= 1 ? .4 : 1;
}
function farTree() {
  if (!layered() || !home) return; if (far.spot < 0 || now - far.at > 350) { far.at = now; const first = far.spot < 0; seat(); if (first) { far.x = SPOTS[far.spot][0] * vw(); far.y = SPOTS[far.spot][1] * vh(); } }
  const [a, b] = SPOTS[far.spot], X = a * vw() - clamp((cam.x - (cur().ax || 0)) * .05, -30, 30), Y = b * vh() - clamp((cam.y - (cur().ay || 0)) * .05, -24, 24); far.x += (X - far.x) * .05; far.y += (Y - far.y) * .05; far.hot += ((far.over ? 1 : 0) - far.hot) * .16; far.vis = (far.vis ?? 0) + ((far.over ? 1 : far.cover) - (far.vis ?? 0)) * .08;
  const deep = !home.net, list = deep ? (netz.data ? [...netz.data.drives.map(d => [d.letter[0], 0, d.off]), ...netz.data.hosts.map(h => [h.name.toUpperCase(), 1, h.ms == null])] : []) : netz.home.map(d => [d.letter[0], 0]), n = Math.min(12, list.length), { x, y, hot } = far, k = dive ? clamp(ride() * 2 - 1, 0, 1) : 1, A = far.vis * k * (.46 + .54 * hot);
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
const atFar = (mx, my) => layered() && far.spot >= 0 && !dive && Math.hypot(mx - far.x, my - far.y) < REACH;
function overFar(on) { if (far.over === on) return; far.over = on; cv.title = on ? T('Ebene wechseln (Strg+E)') : ''; }
function hexa(x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
function showLayer() { // schalter unter den anzeigen
  const b = $('#ebene'); b.hidden = !layered(); if (b.hidden) return; const d = !!home.net, name = T(d ? 'NETZWERK' : 'LOKAL'); b.classList.toggle('tief', d); b.querySelector('small').textContent = `${T('EBENE')} 0${d ? 2 : 1}`; const t = b.querySelector('b'); if (b.name === name) return; const first = !b.name; b.name = name; if (calm || first) t.textContent = name; else decode(t, name, () => { t.textContent = b.name; });
}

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
  const all = boxesOn(cam).filter(b => b[0] < x + W && b[3] > base - n * 14 - 60), free = (i, y0, y1) => { const t = all.some(b => b[1] < y1 && b[3] > y0) ? .3 : 1; return flow.cover[i] = (flow.cover[i] ?? t) + (t - (flow.cover[i] ?? t)) * .1; }, A = (dark ? .5 : .46) * (dive ? Math.abs(ride() * 2 - 1) : 1);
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
