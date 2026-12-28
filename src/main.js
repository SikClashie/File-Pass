// Hauptprozess: Fenster, Dateizugriff, Vorschaubilder.
// Grundregel: Dieses Programm löscht und überschreibt keine Dateien des Nutzers.
const { app, BrowserWindow, ipcMain, protocol, nativeImage, nativeTheme, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { Readable } = require('stream');
const { execFile } = require('child_process');
const os = require('os');
const crypto = require('crypto');
const { pathToFileURL, fileURLToPath } = require('url');
const system = require('./system.js');

// läuft auf windows und linux. alles, was nur eines der beiden kennt, hängt an WIN
const WIN = process.platform === 'win32';
const key = p => (WIN ? p.toLowerCase() : p); // windows unterscheidet groß und klein in namen nicht, linux schon

protocol.registerSchemesAsPrivileged([
  { scheme: 'dm', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

let win = null;

// ---------- einstellungen ----------
const settingsFile = () => path.join(app.getPath('userData'), 'einstellungen.json');
let settings = { pins: [], seen: [] };
function loadSettings() {
  // einmalig aus der zeit vor dem namen File-Pass übernehmen
  const old = path.join(app.getPath('appData'), 'psychopass dateien', 'einstellungen.json');
  if (!process.env.PP_TEST && !fs.existsSync(settingsFile())) try { settings = { ...settings, ...JSON.parse(fs.readFileSync(old, 'utf8')) }; } catch {}
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch {}
}
// die fensterknöpfe liegen auf der oberfläche. linux kann sie nicht durchsichtig machen
const overlay = dark => ({ color: WIN ? '#00000000' : dark ? '#02090c' : '#c9c9cd', symbolColor: dark ? '#e9e8eb' : '#38322f', height: 32 });
const darkNow = () => settings.theme === 'DUNKEL' || (settings.theme === 'WIE WINDOWS' && nativeTheme.shouldUseDarkColors);

// ---------- hilfen ----------
const timeout = (p, ms, fallback) =>
  Promise.race([p.catch(() => fallback), new Promise(r => setTimeout(() => r(fallback), ms))]);

const HIDDEN = /^(\$recycle\.bin|system volume information|desktop\.ini|thumbs\.db|ntuser.*|pagefile\.sys|hiberfil\.sys|swapfile\.sys|dumpstack\.log.*)$/i;

async function entry(full, name = path.basename(full)) {
  const st = await fsp.stat(full);
  return { name, path: full, dir: st.isDirectory(), size: st.size, mtime: st.mtimeMs };
}

// node kennt das windows-merkmal „versteckt“ nicht. der ordner geht als arbeitsordner mit, nie als text in die befehlszeile
const cmd = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe');
function hiddenIn(dir) {
  // unter linux ist versteckt, was mit einem punkt beginnt
  if (!WIN) return fsp.readdir(dir).then(n => new Set(n.filter(x => x.startsWith('.'))), () => new Set());
  if (dir.startsWith('\\\\')) return Promise.resolve(new Set()); // netzpfade kann cmd nicht als arbeitsordner
  return timeout(new Promise(res => execFile(cmd, ['/d', '/u', '/c', 'dir /a:h /b'], { cwd: dir, windowsHide: true, encoding: 'buffer', maxBuffer: 1 << 24 },
    (_e, out) => res(new Set((out || Buffer.alloc(0)).toString('utf16le').split(/\r?\n/).filter(Boolean))))), 1500, new Set());
}

async function list(dir) {
  const [names, hidden] = await Promise.all([fsp.readdir(dir, { withFileTypes: true }), hiddenIn(dir)]);
  const todo = names.filter(d => !HIDDEN.test(d.name) && !d.name.startsWith('~$'));
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: 48 }, async () => {
    while (i < todo.length) {
      const d = todo[i++];
      const full = path.join(dir, d.name);
      try { out.push(await entry(full, d.name)); }
      catch { out.push({ name: d.name, path: full, dir: d.isDirectory(), size: 0, mtime: 0, locked: true }); }
    }
  }));
  for (const e of out) if (hidden.has(e.name)) e.hidden = true;
  return out;
}

let volumeLabels = null;
function labels() {
  volumeLabels ??= new Promise(res => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_LogicalDisk | ForEach-Object { $_.DeviceID + "|" + $_.VolumeName }'],
      { windowsHide: true, timeout: 8000 }, (err, out) => {
        const m = {};
        for (const l of String(out || '').split(/\r?\n/)) { const [k, v] = l.split('|'); if (k) m[k.trim()] = (v || '').trim(); }
        res(m);
      });
  });
  return volumeLabels;
}

// linux: die wurzel und alles, was unter /media, /run/media oder /mnt eingehängt ist
const unOctal = s => s.replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))).replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
async function diskLabels() {
  const dir = '/dev/disk/by-label', m = {};
  let names = []; try { names = await fsp.readdir(dir); } catch {}
  await Promise.all(names.map(async n => { try { m[await fsp.realpath(path.join(dir, n))] = unOctal(n); } catch {} }));
  return m;
}
async function linuxDrives() {
  let mounts = ''; try { mounts = await fsp.readFile('/proc/self/mounts', 'utf8'); } catch {}
  const seen = new Set(), found = [];
  for (const l of mounts.split('\n')) {
    const [dev, mp0, type] = l.split(' '); if (!mp0) continue; const mp = unOctal(mp0);
    if (seen.has(mp) || (mp !== '/' && !/^\/(media|mnt|run\/media)\//.test(mp))) continue;
    seen.add(mp); found.push({ dev: unOctal(dev), mp, net: /^(cifs|smb3|smbfs|nfs4?|fuse\.sshfs)$/.test(type) });
  }
  const [lab, stats] = await Promise.all([
    timeout(diskLabels(), 2500, {}),
    Promise.all(found.map(f => timeout(fsp.statfs(f.mp), 1800, null))),
  ]);
  return (await Promise.all(found.map(async (f, i) => {
    const s = stats[i]; if (!s || !s.blocks) return null;
    const dev = await fsp.realpath(f.dev).catch(() => f.dev);
    return { ...(f.net && { net: f.dev.replace(/^(?:[^@/]*@)?([^:/]+):\/*/, '//$1/') }), letter: f.mp === '/' ? '/' : path.basename(f.mp), path: f.mp, total: s.blocks * s.bsize, free: s.bavail * s.bsize, label: lab[dev] || (f.mp === '/' ? '' : path.basename(f.mp)) };
  }))).filter(Boolean);
}

async function drives() {
  if (!WIN) return linuxDrives();
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const [lab, stats] = await Promise.all([
    timeout(labels(), 2500, {}),
    Promise.all(letters.map(async l => {
      const s = await timeout(fsp.statfs(l + ':\\'), 1800, null); if (!s || !s.blocks) return null;
      const real = await timeout(fsp.realpath(l + ':\\'), 1800, ''); // bei netzlaufwerken kommt \\rechner\freigabe zurück
      return { ...(real.startsWith('\\\\') && { net: real }), letter: l + ':', path: l + ':\\', total: s.blocks * s.bsize, free: s.bavail * s.bsize };
    })),
  ]);
  return stats.filter(Boolean).map(d => ({ ...d, label: lab[d.letter] || '' }));
}

// linux: die liste, die gtk und die meisten programme gemeinsam führen
async function linuxRecent() {
  let xml = ''; try { xml = await fsp.readFile(path.join(os.homedir(), '.local', 'share', 'recently-used.xbel'), 'utf8'); } catch {}
  const attr = (tag, n) => (new RegExp(`\\s${n}="([^"]*)"`).exec(tag) || [])[1];
  const out = [];
  for (const m of xml.matchAll(/<bookmark\s[^>]*>/g)) {
    const href = (attr(m[0], 'href') || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    if (!href.startsWith('file://')) continue;
    let p; try { p = fileURLToPath(href); } catch { continue; }
    const t = Math.max(Date.parse(attr(m[0], 'modified')) || 0, Date.parse(attr(m[0], 'visited')) || 0);
    out.push({ p, t });
  }
  return out.sort((a, b) => b.t - a.t).slice(0, 70);
}

async function recent() {
  if (!WIN) {
    const seen = new Set();
    const found = await Promise.all((await linuxRecent()).map(async l => {
      if (seen.has(l.p)) return null; seen.add(l.p);
      const e = await timeout(entry(l.p), 1500, null);
      return e && !e.dir ? { ...e, used: l.t } : null;
    }));
    const own = await Promise.all(settings.seen.map(async s => {
      if (seen.has(s.path)) return null;
      const e = await timeout(entry(s.path), 1500, null); return e && { ...e, used: s.t };
    }));
    return [...found, ...own].filter(Boolean).sort((a, b) => b.used - a.used).slice(0, 24);
  }
  const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Recent');
  let names = [];
  try { names = (await fsp.readdir(dir)).filter(n => n.toLowerCase().endsWith('.lnk')); } catch {}
  const links = (await Promise.all(names.map(async n => {
    try { return { p: path.join(dir, n), t: (await fsp.stat(path.join(dir, n))).mtimeMs }; } catch { return null; }
  }))).filter(Boolean).sort((a, b) => b.t - a.t).slice(0, 70);
  const seen = new Set();
  const found = await Promise.all(links.map(async l => {
    let target;
    try { target = shell.readShortcutLink(l.p).target; } catch { return null; }
    if (!target || seen.has(target.toLowerCase())) return null;
    seen.add(target.toLowerCase());
    const e = await timeout(entry(target), 1500, null);
    return e && !e.dir ? { ...e, used: l.t } : null;
  }));
  // dazu, was in diesem programm geöffnet wurde (windows führt die liste nicht auf jedem rechner)
  const own = await Promise.all(settings.seen.map(async s => {
    if (seen.has(s.path.toLowerCase())) return null;
    const e = await timeout(entry(s.path), 1500, null); return e && { ...e, used: s.t };
  }));
  return [...found, ...own].filter(Boolean).sort((a, b) => b.used - a.used).slice(0, 24);
}

function places() {
  return [['desktop', 'desktop'], ['dokumente', 'documents'], ['downloads', 'downloads'], ['bilder', 'pictures'], ['musik', 'music'], ['videos', 'videos']]
    .map(([name, key]) => { try { return { name, path: app.getPath(key), dir: true }; } catch { return null; } })
    .filter(p => p && fs.existsSync(p.path));
}

async function readText(file) {
  const MAX = 300 * 1024;
  const fh = await fsp.open(file, 'r');
  try {
    const { size } = await fh.stat();
    const buf = Buffer.alloc(Math.min(size, MAX));
    const { bytesRead } = await fh.read(buf, 0, buf.length, 0);
    const b = buf.subarray(0, bytesRead);
    let text;
    if (b[0] === 0xff && b[1] === 0xfe) text = new TextDecoder('utf-16le').decode(b);
    else {
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(b, { stream: size > MAX }); }
      catch { text = new TextDecoder('windows-1252').decode(b); }
    }
    return { text, cut: size > MAX };
  } finally { await fh.close(); }
}

// ---------- kopieren, verschieben, umbenennen (nie überschreiben) ----------
const exists = p => fsp.lstat(p).then(() => true, e => { if (e.code === 'ENOENT') return false; throw e; });

function checkName(name) {
  const n = String(name).trim();
  if (!WIN) { // linux verbietet nur den schrägstrich und das nullzeichen
    if (!n || n === '.' || n === '..' || /[/\x00]/.test(n)) throw new Error('dieser name geht nicht.');
    return n;
  }
  if (!n || /[<>:"/\\|?*\x00-\x1f]/.test(n) || /[. ]$/.test(n) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n))
    throw new Error('dieser name geht unter windows nicht.');
  return n;
}

async function freeName(dir, name, isDir) {
  if (!(await exists(path.join(dir, name)))) return path.join(dir, name);
  const ext = isDir ? '' : path.extname(name);
  const base = ext ? name.slice(0, -ext.length) : name;
  for (let i = 1; ; i++) {
    const p = path.join(dir, `${base} - ${copyWord}${i > 1 ? ' ' + i : ''}${ext}`);
    if (!(await exists(p))) return p;
  }
}

const inside = (child, parent) => {
  const r = path.relative(path.resolve(parent), path.resolve(child));
  return r === '' || (!r.startsWith('..' + path.sep) && r !== '..' && !path.isAbsolute(r));
};

let job = null;
async function copyFile(src, dest, onBytes) {
  const rd = fs.createReadStream(src, { highWaterMark: 1 << 20 });
  const fh = await fsp.open(dest, 'wx'); // scheitert, falls es das ziel schon gibt
  let done = false;
  try {
    for await (const chunk of rd) {
      if (job.cancel) throw new Error('abgebrochen');
      await fh.writeFile(chunk);
      onBytes(chunk.length);
    }
    done = true;
  } finally {
    await fh.close();
    // nur die eigene, unfertige kopie wird weggeräumt, nie ein original
    if (!done) await fsp.unlink(dest).catch(() => {});
  }
  const st = await fsp.stat(src);
  await fsp.utimes(dest, st.atime, st.mtime).catch(() => {});
}

async function drop({ sources, dest, mode }) {
  if (job) throw new Error('es läuft schon ein kopiervorgang.');
  job = { cancel: false };
  const result = { made: [], skipped: 0, cancelled: false };
  try {
    for (const s of sources) {
      const st = await fsp.stat(s);
      if (st.isDirectory() && inside(dest, s)) throw new Error('ein ordner passt nicht in sich selbst.');
    }
    if (mode === 'move') {
      // verschieben ist nur umbenennen. über laufwerksgrenzen hieße das kopieren und löschen, und gelöscht wird hier nichts
      const destDev = WIN ? null : (await fsp.stat(dest)).dev;
      for (const s of sources) {
        const other = WIN ? path.parse(path.resolve(s)).root.toLowerCase() !== path.parse(path.resolve(dest)).root.toLowerCase() : (await fsp.lstat(s)).dev !== destDev;
        if (other) throw new Error('verschieben geht nur innerhalb eines laufwerks.');
      }
      for (const s of sources) {
        if (key(path.resolve(path.dirname(s))) === key(path.resolve(dest))) continue;
        const st = await fsp.stat(s);
        const t = await freeName(dest, path.basename(s), st.isDirectory());
        await fsp.rename(s, t);
        result.made.push(t);
      }
      return result;
    }
    // erst zählen, dann kopieren
    const plan = [];
    let total = 0;
    const walk = async (src, rel, top) => {
      if (job.cancel) return;
      const st = await fsp.lstat(src);
      if (st.isSymbolicLink()) { result.skipped++; return; }
      if (st.isDirectory()) {
        plan.push({ src, rel, top, dir: true });
        for (const n of await fsp.readdir(src)) await walk(path.join(src, n), path.join(rel, n), top);
      } else { plan.push({ src, rel, top }); total += st.size; }
    };
    for (let i = 0; i < sources.length; i++) await walk(sources[i], '', i);
    const roots = {};
    let bytes = 0, last = 0;
    const tell = (name, force) => {
      const now = Date.now();
      if (!force && now - last < 80) return;
      last = now;
      win?.webContents.send('progress', { name, done: bytes, total });
    };
    for (const p of plan) {
      if (job.cancel) break;
      if (p.rel === '') {
        roots[p.top] = await freeName(dest, path.basename(p.src), p.dir);
        result.made.push(roots[p.top]);
      }
      const t = p.rel ? path.join(roots[p.top], p.rel) : roots[p.top];
      if (p.dir) await fsp.mkdir(t);
      else await copyFile(p.src, t, n => { bytes += n; tell(path.basename(p.src)); });
    }
    tell('', true);
    result.cancelled = job.cancel;
    return result;
  } catch (e) {
    if (job.cancel) { result.cancelled = true; return result; }
    throw e;
  } finally { job = null; }
}

// ---------- ordner beobachten ----------
let watcher = null, watchTimer = null, watched = null;
function watch(dir) {
  watcher?.close(); watcher = null; watched = dir; clearTimeout(watchTimer);
  if (!dir) return;
  try {
    watcher = fs.watch(dir, () => {
      clearTimeout(watchTimer);
      watchTimer = setTimeout(() => win?.webContents.send('changed', dir), 500);
    });
    watcher.on('error', () => { watcher?.close(); watcher = null; });
  } catch {}
}

// ---------- vorschaubilder ----------
const thumbs = new Map();
let active = 0; const waiting = [];
async function slot(fn) {
  if (active >= 6) await new Promise(r => waiting.push(r));
  active++;
  try { return await fn(); } finally { active--; waiting.pop()?.(); }
}
// linux: electron hat dort kein createThumbnailFromPath. erst der vorschau-cache des systems, dann die thumbnailer des systems, zuletzt electron selbst (nur jpg und png)
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif', tif: 'image/tiff', tiff: 'image/tiff',
  heic: 'image/heic', heif: 'image/heif', svg: 'image/svg+xml', psd: 'image/vnd.adobe.photoshop', arw: 'image/x-sony-arw', cr2: 'image/x-canon-cr2', cr3: 'image/x-canon-cr3', nef: 'image/x-nikon-nef',
  dng: 'image/x-adobe-dng', raf: 'image/x-fuji-raf', orf: 'image/x-olympus-orf', rw2: 'image/x-panasonic-rw2', mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', mkv: 'video/x-matroska',
  webm: 'video/webm', avi: 'video/x-msvideo', wmv: 'video/x-ms-wmv', mpg: 'video/mpeg', mpeg: 'video/mpeg', mts: 'video/mp2t', m2ts: 'video/mp2t', pdf: 'application/pdf', epub: 'application/epub+zip' };
let thumbnailers = null;
function loadThumbnailers() {
  if (thumbnailers) return thumbnailers;
  thumbnailers = {};
  const dirs = [path.join(os.homedir(), '.local', 'share', 'thumbnailers'), '/usr/local/share/thumbnailers', '/usr/share/thumbnailers'];
  for (const d of dirs) {
    let names = []; try { names = fs.readdirSync(d).filter(n => n.endsWith('.thumbnailer')); } catch {}
    for (const n of names) {
      let text = ''; try { text = fs.readFileSync(path.join(d, n), 'utf8'); } catch { continue; }
      const exec = /^Exec=(.*)$/m.exec(text)?.[1], types = /^MimeType=(.*)$/m.exec(text)?.[1];
      if (!exec || !types) continue;
      const argv = [...exec.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3]);
      for (const t of types.split(';').filter(Boolean)) thumbnailers[t] ??= argv;
    }
  }
  return thumbnailers;
}
// wie glib die adresse einer datei schreibt, davon hängt der name im cache ab
const fileUri = p => 'file://' + p.split('/').map(s => encodeURIComponent(s).replace(/%(24|26|2B|2C|3B|3D|3A|40)/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))).join('/');
async function cachedThumb(p, size) {
  const st = await fsp.stat(p), name = crypto.createHash('md5').update(fileUri(p)).digest('hex') + '.png';
  for (const [dir, px] of [['normal', 128], ['large', 256], ['x-large', 512], ['xx-large', 1024]]) {
    if (px < size) continue;
    const f = path.join(os.homedir(), '.cache', 'thumbnails', dir, name);
    let buf; try { buf = await fsp.readFile(f); } catch { continue; }
    const mt = /Thumb::MTime\0(\d+)/.exec(buf.toString('latin1'))?.[1];
    if (mt && +mt !== Math.floor(st.mtimeMs / 1000)) continue; // veraltet
    const img = nativeImage.createFromBuffer(buf); if (!img.isEmpty()) return img;
  }
  return null;
}
let tmpDir = null;
async function systemThumb(p, size) {
  const argv = loadThumbnailers()[TYPES[path.extname(p).slice(1).toLowerCase()]];
  if (!argv) return null;
  tmpDir ??= await fsp.mkdtemp(path.join(os.tmpdir(), 'file-pass-'));
  const out = path.join(tmpDir, crypto.randomUUID() + '.png');
  const args = argv.slice(1).map(a => a.replace(/%[iousn%]/g, c => ({ '%i': p, '%o': out, '%u': fileUri(p), '%s': String(size), '%n': '', '%%': '%' })[c]));
  try {
    await new Promise((res, rej) => execFile(argv[0], args, { timeout: 15000 }, e => (e ? rej(e) : res())));
    const img = nativeImage.createFromPath(out);
    return img.isEmpty() ? null : img;
  } catch { return null; } finally { fsp.unlink(out).catch(() => {}); } // nur die eigene, vorübergehende datei
}
const fit = (img, size) => { const { width: w, height: h } = img.getSize(), k = size / Math.max(w, h); return k < 1 ? img.resize({ width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)), quality: 'good' }) : img; };
async function linuxThumb(p, size) {
  const img = await cachedThumb(p, size).catch(() => null) || await systemThumb(p, size) || nativeImage.createFromPath(p);
  return fit(img, size);
}

async function thumb(p, size, version) {
  const key = `${p}|${size}|${version}`;
  if (thumbs.has(key)) { const v = thumbs.get(key); thumbs.delete(key); thumbs.set(key, v); return v; }
  const buf = await slot(async () => {
    const img = WIN ? await nativeImage.createThumbnailFromPath(path.normalize(p), { width: size, height: size }) : await linuxThumb(p, size);
    if (img.isEmpty()) throw new Error('leer');
    return img.toJPEG(85);
  });
  thumbs.set(key, buf);
  if (thumbs.size > 600) thumbs.delete(thumbs.keys().next().value);
  return buf;
}

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.avif': 'image/avif',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/mp4', '.mkv': 'video/x-matroska', '.pdf': 'application/pdf',
  ...Object.fromEntries(['docx', 'docm', 'doc', 'pptx', 'pptm', 'ppsx', 'xlsx', 'xlsm', 'xlsb', 'xls', 'ods'].map(e => ['.' + e, 'application/octet-stream'])) };

async function serve(req) {
  const u = new URL(req.url);
  const p = u.searchParams.get('p');
  try {
    if (u.host === 'thumb') {
      const buf = await thumb(p, Math.min(2560, Number(u.searchParams.get('s')) || 400), u.searchParams.get('v'));
      return new Response(buf, { headers: { 'access-control-allow-origin': '*', 'content-type': 'image/jpeg', 'cache-control': 'max-age=3600' } });
    }
    if (u.host === 'lib') { // schriften und zeichentabellen der pdf-anzeige, nur aus diesen beiden ordnern
      const m = /^\/(cmaps|fonts)\/([\w-]+\.\w+)$/.exec(u.pathname); if (!m) return new Response('', { status: 404 });
      return new Response(await fsp.readFile(path.join(__dirname, 'lib', 'pdf', m[1], m[2])), { headers: { 'access-control-allow-origin': '*' } });
    }
    const type = MIME[path.extname(p).toLowerCase()];
    if (u.host !== 'file' || !type) return new Response('', { status: 404 });
    const { size } = await fsp.stat(p);
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
    let start = 0, end = size - 1;
    if (m) {
      if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); }
      else if (m[2]) start = Math.max(0, size - +m[2]);
      if (start > end) return new Response('', { status: 416, headers: { 'content-range': `bytes */${size}` } });
    }
    const headers = { 'access-control-allow-origin': '*', 'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(end - start + 1) };
    if (m) headers['content-range'] = `bytes ${start}-${end}/${size}`;
    return new Response(size ? Readable.toWeb(fs.createReadStream(p, { start, end })) : '', { status: m ? 206 : 200, headers });
  } catch { return new Response('', { status: 404 }); }
}

// ---------- schnittstelle ----------
function handle(name, fn) {
  ipcMain.handle(name, async (_e, arg) => {
    try { return { ok: await fn(arg) }; }
    catch (e) {
      const deny = WIN ? 'windows verweigert den zugriff.' : 'zugriff verweigert.';
      const known = { EPERM: deny, EACCES: deny, ENOENT: 'das gibt es nicht mehr.', EBUSY: 'die datei ist gerade in benutzung.', ENOSPC: 'das laufwerk ist voll.', EEXIST: 'den namen gibt es schon.', EXDEV: 'verschieben geht nur innerhalb eines laufwerks.' };
      return { error: known[e.code] || e.message || String(e) };
    }
  });
}

handle('home', async () => {
  const [d, r] = await Promise.all([drives(), recent()]);
  const pins = (await Promise.all(settings.pins.map(p => timeout(entry(p, path.basename(p) || p), 1500, null)))).filter(Boolean);
  return { places: places(), drives: d, recent: r, pins };
});
// beobachtet wird der zuletzt gefragte ordner, nicht der zuletzt fertig gelesene. sonst geht bei schnellem tabwechsel eine änderung verloren
handle('list', async dir => { const old = watched; watch(dir); try { return await list(dir); } catch (e) { if (watched === dir) watch(old); throw e; } });
// kurzer blick in einen ordner, ohne ihn zu öffnen
handle('peek', async dir => {
  const [all, hidden] = await Promise.all([fsp.readdir(dir, { withFileTypes: true }), settings.hidden ? new Set() : hiddenIn(dir)]);
  const l = all.filter(d => !HIDDEN.test(d.name) && !hidden.has(d.name));
  return { dirs: l.filter(d => d.isDirectory()).length, files: l.filter(d => !d.isDirectory()).length };
});
handle('night', dark => win?.setTitleBarOverlay(overlay(!!dark)));
let copyWord = 'kopie';
handle('tongue', l => { copyWord = { en: 'copy', ja: 'コピー' }[l] || 'kopie'; });
// suche in die tiefe, flache ordner zuerst. treffer kommen häppchenweise, eine neue suche beendet die alte
let hunting = 0;
handle('unsearch', () => { hunting = 0; });
handle('search', async ({ id, q, dirs, deep }) => {
  // linux: von der wurzel aus nicht in /proc, /sys und co., und nicht in laufwerke, die ohnehin eigens durchsucht werden
  const skip = WIN ? new Set() : new Set(['/proc', '/sys', '/dev', '/run', '/snap', '/tmp', '/var/lib', ...dirs]);
  hunting = id; q = q.toLowerCase(); const queue = dirs.map(p => ({ p, l: 0 })), veil = new Map(); let at = 0, busy = 0, total = 0, items = [], last = Date.now();
  const tell = done => { if (hunting !== id) return; last = Date.now(); win?.webContents.send('found', { id, items, done, seen: at }); items = []; };
  const hid = dir => { if (!veil.has(dir)) veil.set(dir, hiddenIn(dir)); return veil.get(dir); };
  const off = async n => { // liegt der ordner selbst oder einer darüber versteckt? erst bei einem treffer nachsehen, das spart zeit
    if (!n.up) return false; if (n.off === undefined) n.off = await off(n.up) || (await hid(n.up.p)).has(path.basename(n.p)); return n.off; };
  const gone = n => { for (; n; n = n.up) if (n.off) return true; return false; };
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (hunting === id && total < 300) {
      const n = queue[at]; if (!n) { if (!busy) return; await new Promise(r => setTimeout(r, 4)); continue; } queue[at++] = undefined; if (gone(n)) continue; busy++;
      try {
        for (const d of await fsp.readdir(n.p, { withFileTypes: true })) {
          if (hunting !== id || total >= 300) break; if (HIDDEN.test(d.name) || d.name.startsWith('~$') || d.isSymbolicLink()) continue; const full = path.join(n.p, d.name);
          if (d.isDirectory() && !skip.has(full)) queue.push({ p: full, l: n.l + 1, up: n });
          if ((deep && !n.l) || !d.name.toLowerCase().includes(q)) continue;
          if (!settings.hidden && (await off(n) || (await hid(n.p)).has(d.name))) { if (n.off) break; continue; }
          total++; items.push({ name: d.name, path: full, dir: d.isDirectory() }); if (Date.now() - last > 150) tell(false);
        }
      } catch {} finally { busy--; }
      if (Date.now() - last > 150) tell(false);
    }
  }));
  tell(true);
});
handle('unwatch', () => watch(null));
handle('net', async () => system.net(await drives()));
handle('pulse', system.pulse);
handle('events', system.events);
handle('text', readText);
handle('drop', drop);
handle('cancel', () => { if (job) job.cancel = true; });
handle('mkdir', async ({ dir, name }) => { const p = path.join(dir, checkName(name)); await fsp.mkdir(p); return p; });
handle('rename', async ({ from, name }) => {
  const to = path.join(path.dirname(from), checkName(name));
  if (to === from) return to;
  if (key(to) !== key(from) && await exists(to)) throw new Error('den namen gibt es schon.');
  await fsp.rename(from, to);
  return to;
});
handle('open', async p => { const e = await shell.openPath(p); if (e) throw new Error(e); });
handle('kofi', () => shell.openExternal('https://ko-fi.com/clashie')); // feste adresse, das fenster kann keine andere öffnen
handle('reveal', p => shell.showItemInFolder(p));
handle('visit', p => {
  settings.seen = [{ path: p, t: Date.now() }, ...settings.seen.filter(s => s.path !== p)].slice(0, 24);
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
});
handle('settings', s => {
  if (s) {
    settings = { ...settings, ...s };
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  }
  return settings;
});

// ---------- fenster ----------
function createWindow(extra = {}) {
  win = new BrowserWindow({
    width: 1360, height: 820, minWidth: 720, minHeight: 520,
    backgroundColor: darkNow() ? '#041a20' : '#f1f0f2',
    titleBarStyle: 'hidden', titleBarOverlay: overlay(darkNow()), show: false,
    icon: path.join(__dirname, WIN ? 'icon.ico' : 'icon.png'),
    ...extra,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, ...(extra.webPreferences || {}) },
  });
  win.removeMenu();
  // auf großen fenstern wächst die ganze schrift mit
  const fit = () => { if (!win) return; const [w, h] = win.getContentSize(); win.webContents.setZoomFactor(Math.round(Math.max(1, Math.min(1.7, w / 1360, h / 820)) * 20) / 20); };
  win.on('resize', fit); win.webContents.on('did-finish-load', fit);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('app-command', (_e, cmd) => { if (cmd === 'browser-backward') win.webContents.send('back'); });
  win.webContents.on('before-input-event', (e, i) => { // esc im vollbild: erst schrumpft der film zurück, dann endet das vollbild
    if (i.type === 'keyDown' && i.key === 'Escape' && win.isFullScreen()) { e.preventDefault(); win.webContents.send('unfull'); }
    if (i.type === 'keyDown' && i.key === 'F12') win.webContents.toggleDevTools(); });
  win.once('ready-to-show', () => (extra.inactive ? win.showInactive() : win.show()));
  // nach dem vollbild eines videos genau die alte größe wiederherstellen, windows legt sonst ein paar pixel drauf
  let before = null;
  ipcMain.removeHandler('fullsoon'); ipcMain.handle('fullsoon', () => { before = win && !win.isMaximized() && !win.isFullScreen() ? win.getBounds() : null; return {}; });
  win.on('leave-full-screen', () => { const b = before; before = null; if (b) setTimeout(() => win?.setBounds(b), 60); });
  win.on('closed', () => { win = null; watch(null); });
  win.loadFile(path.join(__dirname, 'index.html'), { hash: darkNow() ? 'nacht' : '' });
  return win;
}

function start(extra) {
  loadSettings();
  protocol.handle('dm', serve);
  return createWindow(extra);
}

module.exports = { start };
if (!process.env.PP_TEST) {
  if (!app.requestSingleInstanceLock()) app.quit();
  else {
    app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
    app.whenReady().then(() => start());
  }
}
app.on('window-all-closed', () => app.quit());
