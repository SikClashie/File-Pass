// Liest Tabellen und alte Word-Dateien abseits der Oberfläche. Nur Werte: keine Formeln, keine Makros.
importScripts('lib/xlsx.full.min.js');
const ROWS = 2000, COLS = 60;
const MONATE = { January: 'Januar', February: 'Februar', March: 'März', May: 'Mai', June: 'Juni', July: 'Juli', October: 'Oktober', December: 'Dezember', Mar: 'Mär', Oct: 'Okt', Dec: 'Dez', Monday: 'Montag', Tuesday: 'Dienstag', Wednesday: 'Mittwoch', Thursday: 'Donnerstag', Friday: 'Freitag', Saturday: 'Samstag', Sunday: 'Sonntag' };
const isDay = z => typeof z === 'string' && !/^general$/i.test(z) && /[dmyhs]/i.test(z.replace(/"[^"]*"|\\.|\[(?!h+\]|m+\]|s+\])[^\]]*\]|_./gi, ''));
function date(d, de) { // das kurze datum folgt in excel der sprache von windows
  const z = String(d.z).replace(/^m\/d\/yy(yy)?/, de ? 'dd.mm.yyyy' : 'yyyy-mm-dd').replace(/"[^"]*"|\\.|\.(?!0)/g, x => x === '.' ? '\\.' : x); let w; try { w = XLSX.SSF.format(z, d.v); } catch { return String(d.w ?? d.v); } return de ? w.replace(/[A-Z][a-z]{2,}/g, m => MONATE[m] || m) : w;
}
function sheets(book, loc, cut) {
  const de = loc === 'de', out = [];
  for (const [i, name] of book.SheetNames.entries()) {
    if (book.Workbook?.Sheets?.[i]?.Hidden) continue; const s = book.Sheets[name], data = s?.['!data'] || [], rows = [], cols = []; const full = s?.['!fullref'] || s?.['!ref'], end = full ? XLSX.utils.decode_range(full).e : { r: -1, c: -1 };
    for (let r = 0; r < Math.min(ROWS, data.length); r++) {
      const row = []; for (let c = 0; c < Math.min(COLS, data[r]?.length || 0); c++) {
        const d = data[r][c]; if (!d || d.t === 'z') continue; const n = d.t === 'n', day = n && isDay(d.z); let w = day ? date(d, de) : d.t === 'b' && de ? (d.v ? 'WAHR' : 'FALSCH') : String(d.w ?? d.v ?? ''); if (n && de && !day && !/[a-z]/i.test(w)) w = w.replace(/[.,]/g, x => x === '.' ? ',' : '.'); if (!w) continue;
        const cash = !n && book.csv && /^[-+]?[\d.,]+\s?[€$£%]?$/.test(w); w = w.length > 400 ? w.slice(0, 400) + '…' : w; row[c] = n || cash ? [w] : w; cols[c] = Math.max(cols[c] || 0, w.split('\n').reduce((a, l) => Math.max(a, l.length), 0));
      }
      rows.push(row);
    }
    while (rows.length && !rows[rows.length - 1].length) rows.pop();
    out.push({ name, rows, cols: Array.from(cols, c => Math.min(34, Math.max(5, c || 0))), cut: cut || end.r >= ROWS || end.c >= COLS });
  }
  if (!out.length) throw new Error('leer'); return out;
}
function oldWord(buf) { // text eines .doc: die stückliste sagt, wo welche zeichen liegen
  const box = XLSX.CFB.read(new Uint8Array(buf), { type: 'array' }), get = n => { const f = XLSX.CFB.find(box, n); return f && Uint8Array.from(f.content); }, main = get('WordDocument'); if (!main) throw new Error('kein word'); const m = new DataView(main.buffer), flags = m.getUint16(10, true); if (flags & 0x100) throw new Error('encrypted');
  const tab = get(flags & 0x200 ? '1Table' : '0Table'), t = new DataView(tab.buffer), len = m.getUint32(0x4c, true); let p = m.getUint32(0x1a2, true), text = ''; while (tab[p] === 1) p += 3 + t.getUint16(p + 1, true); if (tab[p] !== 2) throw new Error('stückliste');
  const size = t.getUint32(p + 1, true), n = (size - 4) / 12, at = p + 5; for (let i = 0; i < n && text.length < 4e5; i++) { const a = t.getUint32(at + i * 4, true), b = Math.min(t.getUint32(at + i * 4 + 4, true), len); if (b <= a) continue; const fc = t.getUint32(at + (n + 1) * 4 + i * 8 + 2, true), slim = fc & 0x40000000, from = slim ? (fc & 0x3fffffff) / 2 : fc; text += new TextDecoder(slim ? 'windows-1252' : 'utf-16le').decode(main.subarray(from, from + (b - a) * (slim ? 1 : 2))); }
  let last; do { last = text; text = text.replace(/\x13[^\x13\x14\x15]*(?:\x14([^\x13\x15]*))?\x15/g, '$1'); } while (text !== last);
  return text.replace(/\x07\x07/g, '\n').replace(/\x07/g, '\t').replace(/[\r\x0b\x0c]/g, '\n').replace(/[\x00-\x08\x0e-\x1f]/g, '').trim();
}
const split = s => { const l = s.slice(0, 4000).replace(/"[^"]*"/g, '').split(/\r?\n/, 1)[0]; return [';', '\t', ',', '|'].reduce((a, c) => l.split(c).length > l.split(a).length ? c : a); }; // trennzeichen nach der ersten zeile
onmessage = ({ data: d }) => {
  try {
    if (d.kind === 'doc') return postMessage({ text: oldWord(d.buf) });
    const opt = { dense: true, sheetRows: ROWS + 1, cellFormula: false, cellHTML: false, cellNF: true, bookVBA: false };
    const book = d.kind === 'csv' ? XLSX.read(d.text, { ...opt, type: 'string', raw: true, FS: split(d.text) }) : XLSX.read(new Uint8Array(d.buf), { ...opt, type: 'array' }); book.csv = d.kind === 'csv'; postMessage({ sheets: sheets(book, d.loc, d.cut) });
  } catch (x) { postMessage({ error: String(x?.message || x) }); }
};
