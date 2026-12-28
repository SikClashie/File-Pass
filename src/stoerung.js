'use strict';
// bildstörung: für einen augenblick rutschen ein paar zeilen zur seite, und kleine haufen von blöcken zerfallen wie bei einem gestörten videosignal.
// gerechnet wird nur, solange sie zu sehen ist: das fertige bild wird einmal abgelegt und in stücken versetzt zurückgelegt.
const jolt = { end: 0, next: 0, turn: 0, hard: 1, rows: [], cells: [], film: null, count: 0 };
const SHAKY = ['#panel', '#liste', '#deck', '#meters', '#trail', '#such'];
function shock(hard = 1) {
  if (!prefs.glitch || calm || document.hidden || stage || pile || dive) return; const t = performance.now(), len = 190 + Math.random() * 170 * hard; Object.assign(jolt, { end: t + len, turn: 0, hard }); jolt.count++;
  const l = SHAKY.map(s => $(s)).filter(e => e && !e.hidden && e.offsetWidth), e = l[Math.floor(Math.random() * l.length)], a = (4 + Math.random() * 6) * hard; // ein stück der oberfläche zuckt mit
  if (e && !drag) e.animate([{ translate: '0' }, { translate: `${a}px` }, { translate: `${-a * .6}px 1px` }, { translate: '0' }, { translate: `${a * .4}px` }, { translate: '0' }], { duration: len, easing: 'steps(1)' });
}
function pattern(W, H) { // neues muster, alle maße in punkten der zeichenfläche
  const R = Math.random, px = v => Math.round(v * dpr), rows = [], cells = [], hard = jolt.hard;
  for (let b = 0, n = 1 + (R() < .55 * hard); b < n; b++) { let y = px(60 + R() * (vh() - 130)); const side = R() < .5 ? -1 : 1, m = 5 + Math.floor(R() * 8 * hard); for (let i = 0; i < m && y < H; i++) { const h = px(2 + R() * R() * 20), wave = Math.sin((i + .5) / m * Math.PI); if (R() < .82) rows.push([y, h, px(side * (5 + R() * 44 * hard) * wave)]); y += h; } }
  for (let b = 0, n = R() < .3 ? 0 : 1 + (R() < .4 * hard); b < n; b++) {
    const k = cur().kids[Math.floor(R() * cur().kids.length)], p = k && R() < .7 ? toScreen(k.x, k.y) : [R() * vw(), R() * vh()], c = px([10, 14, 20][Math.floor(R() * 3)]), w = 4 + Math.floor(R() * 6), h = 2 + Math.floor(R() * 4), x0 = Math.round(px(p[0]) / c - w * R()) * c, y0 = Math.round(px(p[1]) / c - h / 2) * c;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (R() > .72 - .5 * Math.abs((i + .5) / w - .5) - .4 * Math.abs((j + .5) / h - .5)) continue; const x = x0 + i * c, y = y0 + j * c, q = R(); if (x < 0 || y < px(50) || x + c > W || y + c > H) continue;
      cells.push(q < .5 ? [x, y, c, clamp(x + (Math.floor(R() * 9) - 4) * c, 0, W - c), clamp(y + (Math.floor(R() * 5) - 2) * c, 0, H - c), c] : q < .84 ? [x, y, c, x, y, Math.max(2, c >> 2)] : [x, y, c, -1, R() < .7 ? .16 + R() * .3 : .6, 0]); }
  }
  Object.assign(jolt, { rows, cells });
}
function scramble(W, H) {
  if (!prefs.glitch || calm) return; if (!jolt.next) jolt.next = now + 5000; if (pile || dive) { jolt.end = 0; return; } if (now > jolt.next) { jolt.next = now + 9000 + Math.random() * 20000; shock(.7); } if (now > jolt.end) return;
  if (now > jolt.turn) { jolt.turn = now + 38 + Math.random() * 40; if (jolt.rows.length && Math.random() < .2) { jolt.rows = []; jolt.cells = []; } else pattern(W, H); } if (!jolt.rows.length && !jolt.cells.length) return;
  const f = jolt.film ||= document.createElement('canvas'); if (f.width !== W || f.height !== H) { f.width = W; f.height = H; } const q = f.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(cv, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; const soft = g.imageSmoothingEnabled;
  jolt.rows.forEach(([y, h, dx], i) => { g.clearRect(0, y, W, h); g.drawImage(f, 0, y, W, h, dx, y, W, h); g.drawImage(f, dx > 0 ? W - dx : 0, y, Math.abs(dx) || 1, h, dx > 0 ? 0 : W + dx, y, Math.abs(dx) || 1, h); if (i % 3 === 1) { g.globalAlpha = .38; g.drawImage(f, 0, y, W, h, dx * 1.5, y, W, h); g.globalAlpha = 1; } });
  g.imageSmoothingEnabled = false; for (const [x, y, c, sx, sy, s] of jolt.cells) if (sx < 0) { g.globalAlpha = sy; g.fillStyle = sy > .5 ? INK : CY; g.fillRect(x, y, c, c); g.globalAlpha = 1; } else { g.clearRect(x, y, c, c); g.drawImage(f, sx, sy, s, s, x, y, c, c); } // versetzte oder grob aufgeblasene blöcke
  g.imageSmoothingEnabled = soft;
}
