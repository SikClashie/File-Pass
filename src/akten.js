// Dokumente für die Vorschau. PDF, Word und PowerPoint werden Seite für Seite zu Bildern, die der Bildbetrachter zeigt. Excel wird eine Tabelle.
// Alles bleibt auf dem Rechner: Makros werden nie ausgeführt, verlinkte Inhalte nie geladen.
const SEITEN = /^(pdf|docx|docm|pptx|pptm|ppsx)$/, TABELLE = /^(xlsx|xlsm|xlsb|xls|ods|csv)$/;
const ZUGROSS = 'Für die Vorschau zu groß. Mit ÖFFNEN startet dein eigenes Programm.', UNLESBAR = 'Diese Datei lässt sich nicht als Vorschau lesen.', KENNWORT = 'Diese Datei ist mit einem Kennwort geschützt.';
const fehler = t => Object.assign(new Error(t), { klar: true });
const warum = x => x?.klar ? x.message : x?.name === 'PasswordException' || /password|encrypt/i.test(x?.message) ? KENNWORT : UNLESBAR;
async function bytes(it, max) { if (it.size > max) throw fehler(ZUGROSS); const r = await fetch(dm('file', it)); if (!r.ok) throw fehler(UNLESBAR); return r.arrayBuffer(); }
async function packed(it) { // office-dateien sind zip-archive. was entpackt riesig wäre, bleibt zu
  const buf = await bytes(it, 8e7), b = new Uint8Array(buf); if (b[0] === 0xd0 && b[1] === 0xcf) throw fehler(KENNWORT); // verschlüsselte stecken in einem alten behälter
  const zip = await JSZip.loadAsync(buf); let all = 0; zip.forEach((_p, f) => { all += f._data?.uncompressedSize || 0; }); if (all > 5e8) throw fehler(ZUGROSS); return { buf, zip };
}
const blatt = (w, h, max) => { const k = max / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); return c; };

// eine akte: ready liefert { pages, draw(seite, längste kante) }, image macht daraus ein bild, end räumt auf
function akte(it) {
  const e = ext(it), urls = []; let done = false, close = null;
  const ready = (e === 'pdf' ? pdfAkte : e.startsWith('doc') ? wordAkte : folienAkte)(it).then(d => { if (done) d.close?.(); close = d.close; return d; });
  return { ready, end() { done = true; close?.(); urls.forEach(u => URL.revokeObjectURL(u)); }, async image(k, max) {
    const c = await (await ready).draw(k, max), b = await new Promise(r => c.toBlob(r, 'image/png')), n = new Image(); c.width = 0; if (!b) throw fehler(UNLESBAR); n.src = URL.createObjectURL(b); urls.push(n.src); if (urls.length > 8) URL.revokeObjectURL(urls.shift()); await n.decode(); return n;
  } };
}

// ---------- pdf ----------
let pdfLib = null;
async function pdfAkte(it) {
  const lib = await (pdfLib ??= import('./lib/pdf/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('lib/pdf/pdf.worker.min.mjs', location.href).href; return m; }));
  const opt = { cMapUrl: `${api.dm || 'dm://'}lib/cmaps/`, cMapPacked: true, standardFontDataUrl: `${api.dm || 'dm://'}lib/fonts/`, wasmUrl: new URL('lib/pdf/wasm/', location.href).href, useWasm: false, useWorkerFetch: false, disableAutoFetch: true, disableStream: true, rangeChunkSize: 1 << 18, verbosity: 0 };
  if (it.size < 4e6) opt.data = new Uint8Array(await bytes(it, 4e6));
  else { // große dateien nur stückweise, dort wo gerade gelesen wird
    const src = opt.range = new lib.PDFDataRangeTransport(it.size, null);
    src.requestDataRange = (a, b) => fetch(dm('file', it), { headers: { range: `bytes=${a}-${b - 1}` } }).then(r => r.arrayBuffer()).then(d => src.onDataRange(a, new Uint8Array(d)), () => task.destroy());
  }
  const task = lib.getDocument(opt), doc = await task.promise; let last = null;
  return { pages: doc.numPages, close: () => task.destroy(), async draw(k, max) {
    const p = await doc.getPage(k + 1), v = p.getViewport({ scale: 1 }), canvas = blatt(v.width, v.height, max); if (last && last !== p) last.cleanup(); last = p;
    await p.render({ canvas, viewport: p.getViewport({ scale: canvas.width / v.width }), background: '#fff' }).promise; return canvas;
  } };
}

// ---------- seiten aus html ----------
// der browser setzt die seite, ein svg macht ein bild daraus. in so einem bild läuft kein skript und lädt nichts nach
async function rastern(html, w, h, max) {
  const c = blatt(w, h, max), i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:#fff;color:#000">${html}</div></foreignObject></svg>`);
  await i.decode(); const q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height); q.drawImage(i, 0, 0, c.width, c.height); return c;
}

// ---------- word ----------
async function wordAkte(it) {
  const { buf } = await packed(it), host = el('div'), root = host.attachShadow({ mode: 'open' }), css = el('div'), body = el('div'), xml = new XMLSerializer(), ersatz = ', Calibri, Segoe UI, sans-serif';
  host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;color:#000;font:16px/normal Calibri,"Segoe UI",sans-serif;font-stretch:100%;user-select:none'; root.append(css, body); document.body.append(host);
  try {
    await docx.renderAsync(buf, body, css, { inWrapper: false, useBase64URL: true, renderAltChunks: false, renderComments: false, renderChanges: false, ignoreLastRenderedPageBreak: false });
    for (const s of css.querySelectorAll('style')) s.textContent = s.textContent.replace(/font-family:\s*([^;}]+)/g, (_a, f) => `font-family: ${f.trim()}${ersatz}`); for (const s of body.querySelectorAll('[style*=font-family]')) s.style.fontFamily += ersatz; // fehlt eine schrift, soll es wenigstens ähnlich aussehen
    await Promise.all([...body.querySelectorAll('img')].map(i => i.decode?.().catch(() => {})));
    const style = [...css.childNodes].map(n => xml.serializeToString(n)).join(''), pages = [];
    for (const s of body.querySelectorAll('section.docx')) {
      const o = getComputedStyle(s), art = s.querySelector('article'), w = Math.round(s.offsetWidth), h = Math.round(parseFloat(o.minHeight)) || Math.round(w * 1.414), room = h - (parseFloat(o.paddingTop) || 0) - (parseFloat(o.paddingBottom) || 0);
      if (s.offsetHeight <= h * 1.03 || !art) { pages.push({ s, w, h }); continue; } if (getComputedStyle(art).columnCount > 1) { pages.push({ s, w, h: s.offsetHeight }); continue; }
      const blocks = [...art.children].flatMap(e => e.tagName === 'TABLE' ? [...e.rows] : [e]), at = blocks.map(e => e.getBoundingClientRect()); blocks.forEach((e, i) => (e.dataset.b = i)); // word hat hier keinen umbruch vermerkt: ganze absätze und tabellenzeilen auf seiten verteilen
      for (let i = 0; i < blocks.length;) { let j = i; while (j + 1 < blocks.length && at[j + 1].bottom - at[i].top <= room) j++; const n = i === j ? Math.max(1, Math.ceil(at[i].height / room - .03)) : 1; for (let k = 0; k < n; k++) pages.push({ s, w, h, i, j, shift: k * room, room: n > 1 && room }); i = j + 1; }
    }
    if (!pages.length) throw fehler(UNLESBAR);
    return { pages: pages.length, draw: (k, max) => {
      const p = pages[k]; let s = p.s; if ('i' in p) { s = s.cloneNode(true); for (const e of s.querySelectorAll('[data-b]')) if (e.dataset.b < p.i || e.dataset.b > p.j) e.remove(); for (const e of s.querySelectorAll('article > table')) if (!e.rows.length) e.remove(); if (p.room) { const e = s.querySelector('article'); e.style.cssText += `;height:${p.room}px;overflow:hidden`; e.firstElementChild.style.marginTop = -p.shift + 'px'; } }
      return rastern(`${style}<div style="font:16px/normal Calibri,'Segoe UI',sans-serif">${xml.serializeToString(s)}</div>`, p.w, p.h, max);
    } };
  } finally { host.remove(); }
}

// ---------- powerpoint ----------
// vereinfacht: hintergrund, formen, text, bilder und tabellen. diagramme erscheinen als beschrifteter platzhalter
const FORM = { triangle: '50% 0,100% 100%,0 100%', rtTriangle: '0 0,100% 100%,0 100%', diamond: '50% 0,100% 50%,50% 100%,0 50%', parallelogram: '20% 0,100% 0,80% 100%,0 100%', trapezoid: '20% 0,80% 0,100% 100%,0 100%', hexagon: '20% 0,80% 0,100% 50%,80% 100%,20% 100%,0 50%', homePlate: '0 0,80% 0,100% 50%,80% 100%,0 100%', chevron: '0 0,80% 0,100% 50%,80% 100%,0 100%,20% 50%', rightArrow: '0 25%,65% 25%,65% 0,100% 50%,65% 100%,65% 75%,0 75%', leftArrow: '100% 25%,35% 25%,35% 0,0 50%,35% 100%,35% 75%,100% 75%', downArrow: '25% 0,75% 0,75% 65%,100% 65%,50% 100%,0 65%,25% 65%', upArrow: '25% 100%,75% 100%,75% 35%,100% 35%,50% 0,0 35%,25% 35%' };
async function folienAkte(it) {
  const { zip } = await packed(it), cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const doc = p => once('x' + p, async () => { const f = p && zip.file(p); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; });
  const kids = (n, name) => n ? [...n.children].filter(c => c.localName === name) : [], kid = (n, ...way) => { for (const w of way) n = n && [...n.children].find(c => c.localName === w); return n || null; }, num = (n, a, d = 0) => { const v = parseFloat(n?.getAttribute(a)); return isNaN(v) ? d : v; };
  const rel = (n, a) => n?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', a), PX = 9525, safe = s => String(s).replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rels = p => once('r' + p, async () => { const d = await doc(p.replace(/([^/]+)$/, '_rels/$1.rels')), out = {}; for (const r of kids(d?.documentElement, 'Relationship')) if (r.getAttribute('TargetMode') !== 'External') out[r.getAttribute('Id')] = { type: r.getAttribute('Type').split('/').pop(), path: new URL(r.getAttribute('Target'), 'http://x/' + p).pathname.slice(1).split('/').map(decodeURIComponent).join('/') }; return out; });
  const near = async (p, type) => Object.values(await rels(p)).find(r => r.type === type)?.path;
  const media = p => once('m' + p, async () => { const t = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', bmp: 'bmp', svg: 'svg+xml', webp: 'webp' }[p.split('.').pop().toLowerCase()], f = t && zip.file(p); return f ? `data:image/${t};base64,${await f.async('base64')}` : ''; });
  const main = await doc('ppt/presentation.xml'), R = await rels('ppt/presentation.xml'), sz = kid(main?.documentElement, 'sldSz'), W = Math.round(num(sz, 'cx', 12192000) / PX), H = Math.round(num(sz, 'cy', 6858000) / PX);
  const list = kids(kid(main?.documentElement, 'sldIdLst'), 'sldId').map(s => R[rel(s, 'id')]?.path).filter(Boolean); if (!list.length) throw fehler(UNLESBAR);

  async function folie(path) {
    const slide = await doc(path), lp = await near(path, 'slideLayout'), layout = await doc(lp), mp = lp && await near(lp, 'slideMaster'), master = await doc(mp), theme = await doc(mp && await near(mp, 'theme')), tel = kid(theme?.documentElement, 'themeElements'), scheme = {};
    for (const c of kid(tel, 'clrScheme')?.children || []) scheme[c.localName] = c.firstElementChild?.getAttribute('lastClr') || c.firstElementChild?.getAttribute('val') || '000000';
    const map = kid(master?.documentElement, 'clrMap'), over = kid(slide?.documentElement, 'clrMapOvr', 'overrideClrMapping'), named = n => scheme[(over || map)?.getAttribute(n) || { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' }[n] || n], font = { '+mj': kid(tel, 'fontScheme', 'majorFont', 'latin')?.getAttribute('typeface'), '+mn': kid(tel, 'fontScheme', 'minorFont', 'latin')?.getAttribute('typeface') };
    const color = (n, ph) => { // farbe mit aufhellen, abdunkeln und deckkraft
      const c = n && [...n.children].find(x => /Clr$/.test(x.localName)); if (!c) return null; const val = c.getAttribute('val'), hex = c.localName === 'srgbClr' ? val : c.localName === 'sysClr' ? c.getAttribute('lastClr') : c.localName === 'schemeClr' ? (val === 'phClr' ? ph : named(val)) : { black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00', gray: '808080' }[val]; if (!/^[0-9a-f]{6}$/i.test(hex || '')) return null;
      let [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), a = 1; const mod = Object.fromEntries([...c.children].map(m => [m.localName, num(m, 'val') / 1e5]));
      if ('lumMod' in mod || 'lumOff' in mod) { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, L = Math.min(1, Math.max(0, l * (mod.lumMod ?? 1) + (mod.lumOff ?? 0))), d = 1 - Math.abs(2 * l - 1), k = d ? (1 - Math.abs(2 * L - 1)) / d : 0; [r, g, b] = [r, g, b].map(v => L + (v - l) * k); }
      if ('shade' in mod) [r, g, b] = [r, g, b].map(v => v * mod.shade); if ('tint' in mod) [r, g, b] = [r, g, b].map(v => 1 - (1 - v) * mod.tint); if ('alpha' in mod) a = mod.alpha; return `rgba(${[r, g, b].map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(',')},${a})`;
    };
    const paint = async (n, from) => { // füllung: undefined heißt nicht angegeben, leer heißt keine
      for (const c of n?.children || []) {
        if (c.localName === 'noFill') return ''; if (c.localName === 'solidFill') return color(c) || '';
        if (c.localName === 'gradFill') { const st = kids(kid(c, 'gsLst'), 'gs').map(g => [num(g, 'pos') / 1000, color(g)]).filter(g => g[1]).sort((a, b) => a[0] - b[0]); return st.length > 1 ? `linear-gradient(${num(kid(c, 'lin'), 'ang') / 6e4 + 90}deg,${st.map(g => `${g[1]} ${g[0]}%`).join(',')})` : st[0]?.[1] || ''; }
        if (c.localName === 'blipFill') { const p = (await rels(from))[rel(kid(c, 'blip'), 'embed')]?.path, u = p && await media(p); return u ? `url(${u}) center/100% 100% no-repeat` : ''; }
      }
    };
    const holder = sp => kid(sp?.firstElementChild, 'nvPr', 'ph'), shapes = d => [...(d?.documentElement.getElementsByTagNameNS('*', 'sp') || [])], same = t => ({ ctrTitle: 'title', subTitle: 'body', obj: 'body' })[t || 'obj'] || t;
    const parents = ph => { if (!ph) return []; const t = ph.getAttribute('type'), i = ph.getAttribute('idx'), a = shapes(layout).find(s => { const q = holder(s); return q && (i ? q.getAttribute('idx') === i : same(q.getAttribute('type')) === same(t)); }) || shapes(layout).find(s => holder(s) && same(holder(s).getAttribute('type')) === same(t)), typ = same(t || holder(a)?.getAttribute('type')); return [a, shapes(master).find(s => holder(s) && same(holder(s).getAttribute('type')) === typ)].filter(Boolean); };
    const text = (tx, chain, ph, tint) => {
      const kind = same(ph?.getAttribute('type') || holder(chain[0])?.getAttribute('type')), styles = [kid(tx, 'lstStyle'), ...chain.map(s => kid(s, 'txBody', 'lstStyle')), ph ? kid(master?.documentElement, 'txStyles', kind === 'title' ? 'titleStyle' : kind === 'body' ? 'bodyStyle' : 'otherStyle') : null, kid(main.documentElement, 'defaultTextStyle')].filter(Boolean);
      const shrink = num(kid(tx, 'bodyPr', 'normAutofit'), 'fontScale', 1e5) / 1e5, count = {}; let html = '';
      for (const p of kids(tx, 'p')) {
        const pp = kid(p, 'pPr'), lvl = num(pp, 'lvl'), up = [pp, ...styles.map(s => kid(s, `lvl${lvl + 1}pPr`))].filter(Boolean), first = f => { for (const u of up) { const v = f(u); if (v != null) return v; } return null; }, runs = first(u => u === pp ? null : kid(u, 'defRPr')) && up.map(u => kid(u, 'defRPr')).filter(Boolean) || [];
        const of = (r, f, d) => { for (const n of [r, ...runs]) { const v = n && f(n); if (v != null) return v; } return d; }, css = r => { const s = of(r, n => n.getAttribute('sz'), 1800) / 100 * 96 / 72 * shrink, face = of(r, n => kid(n, 'latin')?.getAttribute('typeface'), '+mn-lt'), c = (r && color(kid(r, 'solidFill'))) || tint || of(null, n => color(kid(n, 'solidFill')), null) || `#${named('tx1') || '000000'}`, sup = num(r, 'baseline'); return `font-size:${(sup ? s * .66 : s).toFixed(2)}px;${sup ? `vertical-align:${sup > 0 ? 'super' : 'sub'};` : ''}font-family:'${safe(font[face.slice(0, 3)] || face).replace(/'/g, '')}',Calibri,'Segoe UI',sans-serif;color:${c};${of(r, n => n.getAttribute('b')) === '1' ? 'font-weight:700;' : ''}${of(r, n => n.getAttribute('i')) === '1' ? 'font-style:italic;' : ''}${/^(sng|dbl|heavy)$/.test(of(r, n => n.getAttribute('u')) || '') ? 'text-decoration:underline;' : ''}${of(r, n => n.getAttribute('cap')) === 'all' ? 'text-transform:uppercase;' : ''}`; };
        const run = [...p.children].map(r => r.localName === 'br' ? '<br/>' : /^(r|fld)$/.test(r.localName) ? `<span style="${css(kid(r, 'rPr'))}">${safe(kid(r, 't')?.textContent || '')}</span>` : '').join(''), al = { ctr: 'center', r: 'right', just: 'justify' }[first(u => u.getAttribute('algn'))] || 'left', mar = first(u => u.getAttribute('marL')) / PX, ind = first(u => u.getAttribute('indent')) / PX;
        const dot = first(u => [...u.children].find(c => /^bu(None|Char|AutoNum)$/.test(c.localName)) || null), gap = first(u => kid(u, 'spcBef')), ln = first(u => kid(u, 'lnSpc', 'spcPct')), size = of(kid([...p.children].find(r => r.localName === 'r'), 'rPr') || kid(p, 'endParaRPr'), n => n.getAttribute('sz'), 1800) / 75 * shrink; count[lvl] = dot?.localName === 'buAutoNum' ? (count[lvl] || num(dot, 'startAt', 1) - 1) + 1 : 0;
        const mark = run && dot && dot.localName !== 'buNone' ? `<span style="${css(kid(kid(p, 'r'), 'rPr'))}display:inline-block;text-indent:0;min-width:${Math.max(0, -ind)}px">${dot.localName === 'buChar' ? safe(dot.getAttribute('char').replace(/[\uf000-\uf0ff]/g, '•').replace(/^[§ü]$/, '▪')) : count[lvl] + '.'}</span>` : '';
        html += `<div style="text-align:${al};margin-left:${mar}px;text-indent:${mark ? ind : Math.max(0, ind)}px;margin-top:${html ? num(kid(gap, 'spcPts'), 'val') / 75 + num(kid(gap, 'spcPct'), 'val') / 1e5 * size : 0}px;line-height:${(ln ? num(ln, 'val') / 1e5 : 1) * 1.2};min-height:${(size * 1.2).toFixed(1)}px">${mark}${run}</div>`;
      }
      return html;
    };
    const frameOf = (x, extra = '') => { const o = kid(x, 'off'), s = kid(x, 'ext'), rot = num(x, 'rot') / 6e4; return { w: num(s, 'cx') / PX, h: num(s, 'cy') / PX, css: `position:absolute;box-sizing:border-box;left:${num(o, 'x') / PX}px;top:${num(o, 'y') / PX}px;width:${num(s, 'cx') / PX}px;height:${num(s, 'cy') / PX}px;${rot ? `transform:rotate(${rot}deg);` : ''}${extra}` }; };
    const flip = x => { const a = x?.getAttribute('flipH') === '1', b = x?.getAttribute('flipV') === '1'; return a || b ? `transform:scale(${a ? -1 : 1},${b ? -1 : 1});` : ''; };
    const box = (label, x) => `<div style="${frameOf(x).css}display:flex;align-items:center;justify-content:center;border:1px dashed #999;background:rgba(128,128,128,.1);color:#666;font:600 20px 'Segoe UI',sans-serif">${safe(T(label))}</div>`;
    async function one(n, from, own) {
      const t = n.localName;
      if (t === 'AlternateContent') { const f = kid(n, 'Fallback'); return tree(f?.children.length ? f : kid(n, 'Choice'), from, own); }
      if (t === 'grpSp') { const x = kid(n, 'grpSpPr', 'xfrm'), f = frameOf(x), o = kid(x, 'chOff'), s = kid(x, 'chExt'), kx = f.w / (num(s, 'cx') / PX) || 1, ky = f.h / (num(s, 'cy') / PX) || 1; return `<div style="${f.css}"><div style="position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;transform:scale(${kx},${ky}) translate(${-num(o, 'x') / PX}px,${-num(o, 'y') / PX}px)">${await tree(n, from, own)}</div></div>`; }
      if (t === 'graphicFrame') {
        const x = kid(n, 'xfrm'), data = kid(n, 'graphic', 'graphicData'), tbl = kid(data, 'tbl'); if (!tbl) return box(/chart/.test(data?.getAttribute('uri')) ? 'DIAGRAMM' : 'EINGEBETTETES OBJEKT', x);
        let rows = ''; for (const r of kids(tbl, 'tr')) { let cells = ''; for (const c of kids(r, 'tc')) { if (c.getAttribute('hMerge') === '1' || c.getAttribute('vMerge') === '1') continue; const bg = await paint(kid(c, 'tcPr'), from); cells += `<td colspan="${num(c, 'gridSpan', 1)}" rowspan="${num(c, 'rowSpan', 1)}" style="border:1px solid rgba(128,128,128,.6);padding:4px 9px;vertical-align:${{ ctr: 'middle', b: 'bottom' }[kid(c, 'tcPr')?.getAttribute('anchor')] || 'top'};${bg ? `background:${bg};` : ''}">${text(kid(c, 'txBody'), [], null)}</td>`; } rows += `<tr style="height:${num(r, 'h') / PX}px">${cells}</tr>`; }
        return `<table style="${frameOf(x).css}height:auto;border-collapse:collapse;table-layout:fixed"><colgroup>${kids(kid(tbl, 'tblGrid'), 'gridCol').map(c => `<col style="width:${num(c, 'w') / PX}px"/>`).join('')}</colgroup><tbody>${rows}</tbody></table>`;
      }
      if (!/^(sp|pic|cxnSp)$/.test(t)) return ''; const ph = holder(n); if (ph && !own) return ''; const chain = parents(ph), pr = kid(n, 'spPr'), x = kid(pr, 'xfrm') || chain.map(s => kid(s, 'spPr', 'xfrm')).find(Boolean); if (!x) return '';
      if (t === 'pic') { const p = (await rels(from))[rel(kid(n, 'blipFill', 'blip'), 'embed')]?.path, u = p && await media(p); if (!u) return box('BILD', x); const s = kid(n, 'blipFill', 'srcRect'), [l, o, r, b] = ['l', 't', 'r', 'b'].map(a => num(s, a) / 1e5), kw = 1 / Math.max(.01, 1 - l - r), kh = 1 / Math.max(.01, 1 - o - b); return `<div style="${frameOf(x).css}overflow:hidden;${kid(pr, 'prstGeom')?.getAttribute('prst') === 'ellipse' ? 'border-radius:50%;' : ''}"><img src="${u}" style="position:absolute;max-width:none;width:${kw * 100}%;height:${kh * 100}%;left:${-l * kw * 100}%;top:${-o * kh * 100}%;${flip(x)}"/></div>`; }
      const f = frameOf(x), geo = kid(pr, 'prstGeom')?.getAttribute('prst') || chain.map(s => kid(s, 'spPr', 'prstGeom')?.getAttribute('prst')).find(Boolean), st = kid(n, 'style'); let bg = await paint(pr, from); if (bg === undefined) for (const s of chain) if ((bg = await paint(kid(s, 'spPr'), lp)) !== undefined) break; if (bg === undefined && num(kid(st, 'fillRef'), 'idx')) bg = color(kid(st, 'fillRef'));
      const line = kid(pr, 'ln'), lc = kid(line, 'noFill') ? null : color(kid(line, 'solidFill')) || (num(kid(st, 'lnRef'), 'idx') ? color(kid(st, 'lnRef')) : null), lw = Math.max(1, num(line, 'w', 9525) / PX);
      if (t === 'cxnSp' || geo === 'line' || /Connector/.test(geo)) { const a = x.getAttribute('flipH') === '1' !== (x.getAttribute('flipV') === '1'); return `<svg xmlns="http://www.w3.org/2000/svg" style="${f.css}overflow:visible" width="${f.w}" height="${f.h}"><line x1="0" y1="${a ? f.h : 0}" x2="${f.w}" y2="${a ? 0 : f.h}" stroke="${lc || '#000'}" stroke-width="${lw}"/></svg>`; }
      let back = ''; const own2 = kid(pr, 'custGeom', 'pathLst');
      if (own2) for (const p of kids(own2, 'path')) { const pw = num(p, 'w') || f.w * PX, h = num(p, 'h') || f.h * PX, pt = c => kids(c, 'pt').map(q => `${num(q, 'x')} ${num(q, 'y')}`).join(' '), d = [...p.children].map(c => ({ moveTo: 'M', lnTo: 'L', cubicBezTo: 'C', quadBezTo: 'Q' }[c.localName] || (c.localName === 'close' ? 'Z' : '')) + pt(c)).join(''); back += `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${h}" preserveAspectRatio="none" style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;${flip(x)}"><path d="${d}" fill="${/^rgba/.test(bg || '') ? bg : /rgba\([^)]*\)/.exec(bg || '')?.[0] || 'none'}"${lc ? ` stroke="${lc}" stroke-width="${lw}" vector-effect="non-scaling-stroke"` : ''}/></svg>`; }
      else if (bg || lc) back = `<div style="position:absolute;box-sizing:border-box;inset:0;${bg ? `background:${bg};` : ''}${lc ? `border:${lw}px solid ${lc};` : ''}${geo === 'ellipse' ? 'border-radius:50%;' : /^round/.test(geo) ? `border-radius:${Math.min(f.w, f.h) * .16}px;` : ''}${FORM[geo] ? `clip-path:polygon(${FORM[geo]});` : ''}${flip(x)}"></div>`;
      const tx = kid(n, 'txBody'), bodies = [kid(tx, 'bodyPr'), ...chain.map(s => kid(s, 'txBody', 'bodyPr'))].filter(Boolean), prop = (a, d) => { for (const b of bodies) if (b.hasAttribute(a)) return b.getAttribute(a); return d; }, pad = ['tIns', 'rIns', 'bIns', 'lIns'].map((a, i) => prop(a, i % 2 ? 91440 : 45720) / PX + 'px').join(' ');
      return `<div style="${f.css}">${back}${tx ? `<div style="position:absolute;box-sizing:border-box;inset:0;padding:${pad};display:flex;flex-direction:column;justify-content:${{ ctr: 'center', b: 'flex-end' }[prop('anchor')] || 'flex-start'}"><div style="${prop('wrap') === 'none' ? 'white-space:pre;' : 'white-space:pre-wrap;overflow-wrap:break-word;'}">${text(tx, chain, ph, color(kid(st, 'fontRef')))}</div></div>` : ''}</div>`;
    }
    async function tree(n, from, own) { let s = ''; for (const c of n?.children || []) s += await one(c, from, own); return s; }
    let ground = '#fff'; for (const [d, p] of [[slide, path], [layout, lp], [master, mp]]) { const b = kid(d?.documentElement, 'cSld', 'bg'); if (!b) continue; ground = await paint(kid(b, 'bgPr'), p) || color(kid(b, 'bgRef')) || '#fff'; break; }
    const show = d => d?.documentElement.getAttribute('showMasterSp') !== '0'; let html = `<div style="position:absolute;inset:0;background:${ground}"></div>`;
    if (show(slide)) { if (show(layout)) html += await tree(kid(master?.documentElement, 'cSld', 'spTree'), mp, false); html += await tree(kid(layout?.documentElement, 'cSld', 'spTree'), lp, false); }
    return html + await tree(kid(slide?.documentElement, 'cSld', 'spTree'), path, true);
  }
  return { pages: list.length, draw: async (k, max) => rastern(await folie(list[k]), W, H, max) };
}

// ---------- excel und altes word ----------
// gelesen wird in einem eigenen faden. dauert das zu lange, wird er beendet und die oberfläche bleibt frei
function faden(job, move) { let w, t, off = false; return { end: () => { off = true; clearTimeout(t); w?.terminate(); }, done: new Promise((res, rej) => { w = new Worker('akten-worker.js'); t = setTimeout(() => { w.terminate(); rej(fehler(ZUGROSS)); }, 25000); w.onmessage = e => { clearTimeout(t); w.terminate(); e.data.error ? rej(new Error(e.data.error)) : res(e.data); }; w.onerror = e => { if (off) return e.preventDefault(); clearTimeout(t); rej(fehler(UNLESBAR)); }; w.postMessage(job, move); }) }; }
async function altText(it) { const buf = await bytes(it, 8e7); return { text: (await faden({ kind: 'doc', buf }, [buf]).done.catch(x => { throw new Error(warum(x)); })).text }; }
function tabelle(it) {
  const box = el('div', 'blatt'), roll = el('div', 'gitter'), tabs = el('div', 'reiter'), info = el('p', 'lade', T('WIRD GELESEN')); box.it = it; box.append(info); let job = null, gone = false; box.end = () => { gone = true; job?.end(); };
  const name = c => { let s = ''; for (c++; c; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
  const show = s => {
    const t = el('table'), g = el('colgroup'), head = el('tr'), body = el('tbody'); let at = 0; const wide = s.cols.map(c => Math.round(c * 6.6 + 17)); for (const w of [38, ...wide]) { const c = el('col'); c.style.width = w + 'px'; g.append(c); } t.style.width = 38 + wide.reduce((a, b) => a + b, 0) + 'px'; head.append(el('th')); s.cols.forEach((_c, i) => head.append(el('th', '', name(i)))); const h = el('thead'); h.append(head); t.append(g, h, body);
    const more = () => { const f = document.createDocumentFragment(); for (const end = Math.min(s.rows.length, at + 80); at < end; at++) { const r = el('tr'); r.append(el('th', '', String(at + 1))); for (let c = 0; c < s.cols.length; c++) { const v = s.rows[at][c]; r.append(Array.isArray(v) ? el('td', 'zahl', v[0]) : el('td', '', v || '')); } f.append(r); } body.append(f); };
    more(); roll.onscroll = () => { if (at < s.rows.length && roll.scrollTop + roll.clientHeight > roll.scrollHeight - 500) more(); };
    roll.replaceChildren(s.rows.length ? t : el('p', '', T('(LEER)'))); if (s.cut) roll.append(el('p', '', T('Die Vorschau zeigt nur den Anfang.'))); roll.scrollTo(0, 0); anim(roll, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }], { duration: 520, easing: 'steps(18)' });
  };
  (async () => {
    try {
      let msg, move = []; if (ext(it) === 'csv') { const t = await api.text(it.path); msg = { kind: 'csv', text: t.text, cut: t.cut }; } else { const buf = await bytes(it, 6e7); msg = { kind: 'sheet', buf }; move = [buf]; } if (gone) return;
      job = faden({ ...msg, loc: LANG }, move); const { sheets } = await job.done; if (gone) return; roll.tabIndex = 0; box.style.minHeight = 0; box.replaceChildren(roll);
      if (sheets.length > 1) { sheets.forEach((s, i) => { const b = el('button', '', s.name); b.setAttribute('aria-pressed', !i); b.onclick = () => { for (const x of tabs.children) x.setAttribute('aria-pressed', x === b); show(s); }; tabs.append(b); }); box.append(tabs); } show(sheets[0]);
    } catch (x) { if (gone) return; box.replaceChildren(el('p', '', T(warum(x)))); } settle();
  })(); return box;
}
