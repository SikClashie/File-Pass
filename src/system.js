// Was der rechner über sich und sein netz weiß: rechner und freigaben, auslastung, datenrate, ereignisse.
// nur lesen. gefragt werden der eigene rechner und die rechner, auf denen netzlaufwerke liegen, sonst niemand.
const os = require('os');
const path = require('path');
const fsp = require('fs').promises;
const { connect } = require('net');
const { execFile } = require('child_process');

const WIN = process.platform === 'win32';
const run = (exe, args, more = {}) => new Promise(res => execFile(exe, args, { windowsHide: true, timeout: 8000, maxBuffer: 1 << 23, ...more }, (_e, out) => res(out || '')));
const sys32 = n => path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', n);
const shell = (script, env) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { env: { ...process.env, ...env } });

// ---------- netz ----------
// gemerkte netzlaufwerke (auch getrennte), rechner aus der netzwerkansicht des explorers, anschlüsse mit verbindung
const LOOK = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $m=@(); $h=@(); $n=@()
Get-ChildItem HKCU:\\Network -EA SilentlyContinue | % { $m += @{ l=$_.PSChildName; p=[string]$_.GetValue('RemotePath') } }
try { foreach ($i in (New-Object -ComObject Shell.Application).NameSpace('shell:NetworkPlacesFolder').Items()) { if ($i.Path -match '^\\\\\\\\[^\\\\]+$') { $h += [string]$i.Path } } } catch {}
foreach ($a in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) { if ($a.OperationalStatus -eq 'Up' -and $a.NetworkInterfaceType -ne 'Loopback' -and $a.GetIPProperties().GatewayAddresses.Count) { $n += @{ t=[string]$a.NetworkInterfaceType; s=$a.Speed } } }
@{ m=$m; h=$h; n=$n } | ConvertTo-Json -Compress -Depth 4`;
// antwortzeit: so lange braucht ein verbindungsaufbau, ohne die suche nach der adresse
function knock(host, port = 445) {
  return new Promise(res => {
    let t = performance.now(); const s = connect({ host, port }), end = v => { s.destroy(); res(v); };
    s.setTimeout(1500, () => end(null)); s.on('lookup', () => { t = performance.now(); }); s.on('connect', () => end(performance.now() - t)); s.on('error', () => end(null));
  });
}
async function shares(host) { // der rechnername geht als umgebungsvariable mit, nie als text in den befehl
  const out = await shell('$o = net view "\\\\$env:FP_HOST" 2>$null; [Console]::OutputEncoding=[Text.Encoding]::UTF8; $o', { FP_HOST: host }), l = out.split(/\r?\n/);
  return l.slice(l.findIndex(x => /^-{5,}/.test(x)) + 1).map(x => x.split(/\s{2,}/)).filter(x => x.length > 1 && x[0] && !x[0].endsWith('$') && !/druck|print|ipc|プリンタ/i.test(x[1])).map(x => x[0].trim());
}
const hostOf = p => /^[\\/]{2}([^\\/]+)[\\/]([^\\/]+)/.exec(p) || [];
const okay = h => /^[\p{L}\p{N}._-]+$/u.test(h);
async function net(drives) { // drives: alle laufwerke, die aus dem netz tragen ihre herkunft in net
  let info = {}; if (WIN) try { info = JSON.parse(await shell(LOOK)); } catch {}
  const list = x => [x ?? []].flat(), all = drives.filter(d => d.net), hosts = new Map();
  for (const m of list(info.m)) { const letter = m.l + ':'; if (m.p && !drives.some(d => d.letter === letter)) all.push({ letter, path: letter + '\\', net: m.p, total: 0, free: 0, label: '', off: true }); }
  const host = n => { const k = n.toLowerCase(); if (!hosts.has(k)) hosts.set(k, { name: n, shares: [] }); return hosts.get(k); };
  for (const d of all) { const [, h, s] = hostOf(d.net); if (!h) continue; if (WIN) d.label = d.label || s; const o = host(h); if (!o.shares.some(x => x.name.toLowerCase() === s.toLowerCase())) o.shares.push({ name: s, path: WIN ? `\\\\${h}\\${s}` : d.path }); }
  for (const h of list(info.h)) host(h.replace(/^\\+/, ''));
  await Promise.all([...hosts.values()].slice(0, 16).filter(h => okay(h.name)).map(async h => {
    h.ms = await knock(h.name); if (!WIN || h.ms === null) return;
    for (const s of await shares(h.name)) if (!h.shares.some(x => x.name.toLowerCase() === s.toLowerCase())) h.shares.push({ name: s, path: `\\\\${h.name}\\${s}` });
  }));
  return { drives: all.sort((a, b) => a.letter.localeCompare(b.letter)), hosts: [...hosts.values()].sort((a, b) => a.name.localeCompare(b.name)), links: list(info.n).map(n => ({ kind: n.t, speed: n.s })) };
}

// ---------- puls ----------
let cpu0 = null, net0 = null;
const cpuNow = () => os.cpus().reduce((a, c) => { const t = c.times, all = t.user + t.nice + t.sys + t.idle + t.irq; return [a[0] + all, a[1] + t.idle]; }, [0, 0]);
async function traffic() { // empfangen und gesendet seit dem start, in bytes
  if (WIN) { const m = /^\D*(\d+)\s+(\d+)\s*$/m.exec((await run(sys32('netstat.exe'), ['-e'], { timeout: 2500 })).replace(/^(?!.*\d).*$/gm, '')); return m && [+m[1], +m[2]]; }
  const l = (await fsp.readFile('/proc/net/dev', 'utf8').catch(() => '')).split('\n').map(x => x.trim().split(/[:\s]+/)).filter(x => x.length > 10 && x[0] !== 'lo' && /^\d+$/.test(x[1]));
  return l.length ? l.reduce((a, x) => [a[0] + +x[1], a[1] + +x[9]], [0, 0]) : null;
}
async function pulse() {
  const c = cpuNow(), was = cpu0; cpu0 = c; const all = was ? c[0] - was[0] : 0, cpu = all > 0 ? 1 - (c[1] - was[1]) / all : 0;
  const b = await traffic(), t = performance.now(), n = net0; net0 = b && { b, t }; let rx = 0, tx = 0;
  if (b && n) { const s = Math.max(.2, (t - n.t) / 1000), d = i => (b[i] >= n.b[i] ? b[i] - n.b[i] : WIN ? b[i] - n.b[i] + 2 ** 32 : 0) / s; rx = d(0); tx = d(1); } // windows zählt hier nur bis 4 GB und beginnt dann von vorn
  return { cpu, used: os.totalmem() - os.freemem(), total: os.totalmem(), rx, tx, up: os.uptime() };
}

// ---------- ereignisse ----------
const seen = {}; let cursor = '';
const plain = s => s.replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
async function log(name) { // die neuesten einträge eines windows-protokolls, danach nur noch, was dazukam
  const q = seen[name] ? [`/q:*[System[(EventRecordID>${seen[name]})]]`] : [], xml = (await run(sys32('wevtutil.exe'), ['qe', name, '/c:8', '/rd:true', '/f:RenderedXml', '/uni:true', ...q], { encoding: 'buffer' })), out = [];
  const text = Buffer.isBuffer(xml) ? (xml[1] === 0 || xml[0] === 0xff ? xml.toString('utf16le') : xml.toString('utf8')) : '';
  for (const [e] of text.matchAll(/<Event [\s\S]*?<\/Event>/g)) {
    const get = r => r.exec(e)?.[1] || '', nr = +get(/<EventRecordID>(\d+)/); seen[name] = Math.max(seen[name] || 0, nr);
    out.push({ t: Date.parse(get(/SystemTime=['"]([^'"]+)/)) || 0, level: +get(/<Level>(\d)/), from: plain(get(/<Provider Name=['"]([^'"]*)/)).replace(/^Microsoft-Windows-/, ''), id: get(/<EventID[^>]*>(\d+)/), text: plain(get(/<Message>([\s\S]*?)<\/Message>/)).slice(0, 220) });
  }
  return out;
}
async function journal() {
  const out = [], l = String(await run('journalctl', ['-q', '--no-pager', '-o', 'json', '-n', '12', ...(cursor ? ['--after-cursor=' + cursor] : [])])).split('\n');
  for (const x of l) try { const j = JSON.parse(x), p = +j.PRIORITY; cursor = j.__CURSOR || cursor; if (typeof j.MESSAGE === 'string') out.push({ t: j.__REALTIME_TIMESTAMP / 1000, level: p <= 3 ? 2 : p === 4 ? 3 : 4, from: j.SYSLOG_IDENTIFIER || j._COMM || '', id: '', text: j.MESSAGE.replace(/\s+/g, ' ').slice(0, 220) }); } catch {}
  return out;
}
const events = async () => (WIN ? (await Promise.all(['System', 'Application'].map(log))).flat() : await journal()).sort((a, b) => a.t - b.t).slice(-12);

module.exports = { net, pulse, events };
