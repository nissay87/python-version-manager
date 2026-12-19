#!/usr/bin/env node
'use strict';
/**
 * Python Version Manager - Node.js backend (zero dependencies, Node 18+)
 *
 *  - scans every Python / Anaconda / Miniconda on the machine
 *  - checks PATH (user / system / session) and which `python` wins
 *  - builds a PLAN (list of exact commands) for every change; nothing is
 *    executed until the user confirms the plan in the UI
 *  - streams all command output live to the in-app terminal (Server-Sent Events)
 *
 * Windows : winget / scoop / python.org / anaconda.com
 * macOS   : Homebrew / pyenv / anaconda.com
 * Linux   : Homebrew / pyenv / anaconda.com
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');

const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const argv = process.argv.slice(2);
const argVal = (n) => { const a = argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : null; };
const PORT = Number(argVal('port') || process.env.PORT) || 8765;
const NO_OPEN = argv.includes('--no-open') || !!process.env.NO_OPEN;
const HOST = '127.0.0.1';
const FTP = 'https://www.python.org/ftp/python/';
const ANACONDA = 'https://repo.anaconda.com/archive/';
const MINICONDA = 'https://repo.anaconda.com/miniconda/';
const UA = 'Mozilla/5.0 (PythonVersionManager)';

/* ------------------------------------------------------------------ */
/* logging / SSE                                                       */
/* ------------------------------------------------------------------ */
const clients = new Set();
const logBuf = [];
function emit(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) c.write(msg);
}
function log(text, tag) {
  const e = { t: Date.now(), text: String(text), tag: tag || '' };
  logBuf.push(e);
  if (logBuf.length > 2500) logBuf.shift();
  emit('log', e);
}

/* ------------------------------------------------------------------ */
/* small utils                                                         */
/* ------------------------------------------------------------------ */
const q = (a) => (/[\s&()^|<>"]/.test(a) ? `"${String(a).replace(/"/g, '\\"')}"` : String(a));
const vparts = (v) => (String(v).match(/\d+/g) || []).slice(0, 3).map(Number);
const cmpV = (a, b) => {
  const x = vparts(a), y = vparts(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};
const minorOf = (v) => vparts(v).slice(0, 2).join('.');
const natkey = (s) => {
  const n = (String(s).match(/\d+/g) || []).map(Number);
  return /latest/i.test(s) ? [1e9, n[0] || 0] : n;
};
const natCmp = (a, b) => {
  const x = natkey(a), y = natkey(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (y[i] || 0) - (x[i] || 0);
    if (d) return d; // newest first
  }
  return 0;
};
const keyOf = (p) => {
  let rp; try { rp = fs.realpathSync(p); } catch { rp = p; }
  return IS_WIN ? rp.toLowerCase() : rp;
};
const isExec = (p) => { try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile(); } catch { return false; } };

function spawnP(file, args, opts = {}) {
  if (IS_WIN && /\.(cmd|bat)$/i.test(file)) {
    const line = [file, ...args].map(q).join(' ');
    return spawn(line, { shell: true, windowsHide: true });
  }
  return spawn(file, args, { windowsHide: true, windowsVerbatimArguments: !!opts.verbatim });
}

function capture(file, args, { timeout = 120000 } = {}) {
  return new Promise((resolve) => {
    let out = '', err = '', p;
    try { p = spawnP(file, args); } catch (e) { return resolve({ code: -1, out: '', err: String(e) }); }
    const t = setTimeout(() => { try { p.kill(); } catch {} }, timeout);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, out, err: String(e) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

class LineSplitter {
  constructor(fn) { this.buf = ''; this.fn = fn; }
  push(d) {
    this.buf += d.toString();
    const parts = this.buf.split(/\r\n|\r|\n/);
    this.buf = parts.pop();
    parts.forEach((l) => this.fn(l));
  }
  flush() { if (this.buf) this.fn(this.buf); this.buf = ''; }
}

function stream(file, args, { verbatim, display, okCodes = [0] } = {}) {
  return new Promise((resolve) => {
    log('> ' + (display || [file, ...args].map(q).join(' ')), 'cmd');
    let p;
    try { p = spawnP(file, args, { verbatim }); } catch (e) { log('Cannot start command: ' + e.message, 'err'); return resolve(1); }
    const emitLine = (l) => {
      l = l.trimEnd();
      if (!l.trim() || /^#< CLIXML/.test(l) || /^<Objs/.test(l)) return;
      log(l);
    };
    const a = new LineSplitter(emitLine), b = new LineSplitter(emitLine);
    p.stdout.on('data', (d) => a.push(d));
    p.stderr.on('data', (d) => b.push(d));
    p.on('error', (e) => { log('Cannot start command: ' + e.message, 'err'); resolve(1); });
    p.on('close', (code) => {
      a.flush(); b.flush();
      const ok = okCodes.includes(code);
      log(`[exit code ${code}]`, ok ? 'ok' : 'err');
      resolve(ok ? 0 : code || 1);
    });
  });
}

function runPs(script) {
  const enc = Buffer.from("$ProgressPreference='SilentlyContinue'; " + script, 'utf16le').toString('base64');
  return stream('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { display: 'powershell: ' + script });
}

function findInPath(name) {
  const out = [];
  for (const d of (process.env.PATH || '').split(path.delimiter)) {
    if (!d) continue;
    const p = path.join(d, name);
    if (isExec(p)) out.push(p);
  }
  return out;
}
async function whereAll(name) {
  if (!IS_WIN) return findInPath(name);
  const r = await capture('where', [name], { timeout: 15000 });
  return r.code === 0 ? r.out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
}
const whereFirst = async (n) => (await whereAll(n))[0] || null;

/* ------------------------------------------------------------------ */
/* http                                                                */
/* ------------------------------------------------------------------ */
function request(url, { method = 'GET', maxRedirects = 5 } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request(
      { hostname: u.hostname, path: u.pathname + u.search, method, headers: { 'User-Agent': UA }, timeout: 30000 },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          return resolve(request(new URL(res.headers.location, url).toString(), { method, maxRedirects: maxRedirects - 1 }));
        }
        resolve(res);
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}
async function httpGet(url) {
  const res = await request(url);
  if (res.statusCode !== 200) { res.resume(); throw new Error(`HTTP ${res.statusCode} for ${url}`); }
  res.setEncoding('utf8');
  let d = '';
  for await (const c of res) d += c;
  return d;
}
async function head(url) {
  try { const r = await request(url, { method: 'HEAD' }); r.resume(); return r.statusCode === 200; } catch { return false; }
}
async function download(url, dest) {
  const res = await request(url);
  if (res.statusCode !== 200) { res.resume(); throw new Error('HTTP ' + res.statusCode); }
  const total = Number(res.headers['content-length']) || 0;
  let done = 0, last = -10;
  const f = fs.createWriteStream(dest);
  res.on('data', (c) => {
    done += c.length;
    if (total) {
      const pct = Math.floor((done * 100) / total);
      if (pct >= last + 10) { last = pct; log(`  ${pct}%  (${(done / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB)`); }
    }
  });
  await new Promise((ok, bad) => { res.pipe(f); f.on('finish', ok); f.on('error', bad); res.on('error', bad); });
}
const cache = new Map();
async function cachedGet(url) {
  if (!cache.has(url)) cache.set(url, await httpGet(url));
  return cache.get(url);
}

/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */
const state = {
  managers: {},          // name -> { path, version }
  admin: false,
  pythons: new Map(),
  latest: {},
  warnings: [],
  busy: false,
  task: '',
};

function sortedPythons() {
  return [...state.pythons.values()].sort((a, b) => cmpV(b.version, a.version) || a.kind.localeCompare(b.kind));
}
function publicState() {
  return {
    platform: process.platform, arch: process.arch,
    managers: state.managers, admin: state.admin, latest: state.latest, warnings: state.warnings,
    busy: state.busy, task: state.task, pythons: sortedPythons(),
  };
}

async function withTask(name, fn) {
  if (state.busy) throw new Error('Another task is running: ' + state.task);
  state.busy = true; state.task = name;
  emit('busy', { busy: true, task: name });
  try { return await fn(); }
  catch (e) { log('ERROR: ' + e.message, 'err'); }
  finally {
    state.busy = false; state.task = '';
    emit('busy', { busy: false });
    emit('state', publicState());
  }
}

/* ------------------------------------------------------------------ */
/* package managers                                                    */
/* ------------------------------------------------------------------ */
const scoopRoot = () => process.env.SCOOP || path.join(os.homedir(), 'scoop');
const versionOf = async (p) => {
  if (!p) return '';
  const r = await capture(p, ['--version'], { timeout: 30000 });
  const m = r.out.match(/v?\d+\.\d+(?:\.\d+)*/);
  return m ? m[0] : '';
};

async function refreshManagers() {
  if (IS_WIN) {
    let winget = await whereFirst('winget');
    if (!winget) {
      const a = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps', 'winget.exe');
      if (fs.existsSync(a)) winget = a;
    }
    const shims = path.join(scoopRoot(), 'shims');
    let scoop = null;
    const sc = path.join(shims, 'scoop.cmd');
    if (fs.existsSync(sc)) scoop = sc; else scoop = await whereFirst('scoop.cmd');
    if (scoop && !(process.env.PATH || '').toLowerCase().includes(shims.toLowerCase())) {
      process.env.PATH = shims + ';' + (process.env.PATH || '');
    }
    state.managers = {
      winget: { path: winget, version: await versionOf(winget) },
      scoop: { path: scoop, version: await versionOf(scoop) },
    };
    state.admin = (await capture('fltmc', [], { timeout: 10000 })).code === 0;
    log(`winget: ${winget || 'not found'}   |   scoop: ${scoop || 'not found'}${state.admin ? '   |   running as administrator' : ''}`);
  } else {
    const home = os.homedir();
    const brew = [...findInPath('brew'), '/opt/homebrew/bin/brew', '/usr/local/bin/brew', '/home/linuxbrew/.linuxbrew/bin/brew'].find(isExec) || null;
    const pyenv = [...findInPath('pyenv'), path.join(home, '.pyenv', 'bin', 'pyenv')].find(isExec) || null;
    state.managers = {
      brew: { path: brew, version: await versionOf(brew) },
      pyenv: { path: pyenv, version: await versionOf(pyenv) },
    };
    state.admin = typeof process.getuid === 'function' && process.getuid() === 0;
    log(`brew: ${brew || 'not found'}   |   pyenv: ${pyenv || 'not found'}${state.admin ? '   |   running as root' : ''}`);
  }
  emit('state', publicState());
}

/* ------------------------------------------------------------------ */
/* PATH inspection                                                     */
/* ------------------------------------------------------------------ */
async function regPath(hive) {
  const key = hive === 'user' ? 'HKCU\\Environment' : 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment';
  const r = await capture('reg', ['query', key, '/v', 'Path'], { timeout: 15000 });
  const m = r.out.match(/Path\s+REG_(?:EXPAND_)?SZ\s+(.*)/i);
  return m ? m[1].trim() : '';
}
const expandVars = (s) => s.replace(/%([^%]+)%/g, (m, n) => process.env[n] ?? m);
const norm = (p) => {
  p = (IS_WIN ? expandVars(p) : p).trim().replace(/[\\/]+$/, '');
  return IS_WIN ? p.toLowerCase() : p;
};
async function loadPathSets() {
  const toSet = (s, d) => new Set(s.split(d).filter(Boolean).map(norm));
  const proc = toSet(process.env.PATH || '', path.delimiter);
  if (!IS_WIN) return { user: new Set(), machine: new Set(), proc };
  const [u, m] = await Promise.all([regPath('user'), regPath('machine')]);
  return { user: toSet(u, ';'), machine: toSet(m, ';'), proc };
}
function pathScope(sets, dir) {
  const d = norm(dir);
  if (sets.user.has(d)) return 'User';
  if (sets.machine.has(d)) return 'System';
  if (sets.proc.has(d)) return IS_WIN ? 'Session' : 'PATH';
  return null;
}

/* ------------------------------------------------------------------ */
/* discovery                                                           */
/* ------------------------------------------------------------------ */
function listDir(d) { try { return fs.readdirSync(d); } catch { return []; } }
function addDirs(out, base, rx, sub) {
  if (!base) return;
  for (const n of listDir(base)) {
    if (rx.test(n)) { const p = path.join(base, n, sub); if (fs.existsSync(p)) out.add(p); }
  }
}

function winCandidates() {
  const E = process.env, home = os.homedir(), out = new Set();
  const la = E.LOCALAPPDATA, pf = E.ProgramFiles, pf86 = E['ProgramFiles(x86)'], pd = E.ProgramData;
  if (la) {
    addDirs(out, path.join(la, 'Programs', 'Python'), /^Python/i, 'python.exe');
    addDirs(out, path.join(la, 'Python'), /./, 'python.exe');          // Python install manager (3.14+)
    addDirs(out, la, /onda/i, 'python.exe');
  }
  addDirs(out, pf, /^Python/i, 'python.exe');
  addDirs(out, pf86, /^Python/i, 'python.exe');
  addDirs(out, 'C:\\', /^Python/i, 'python.exe');
  for (const s of [scoopRoot(), E.SCOOP_GLOBAL || (pd && path.join(pd, 'scoop'))]) {
    if (!s) continue;
    addDirs(out, path.join(s, 'apps'), /^python/i, path.join('current', 'python.exe'));
    addDirs(out, path.join(s, 'apps'), /conda/i, path.join('current', 'python.exe'));
  }
  addDirs(out, home, /onda/i, 'python.exe');
  addDirs(out, pd, /onda/i, 'python.exe');
  return out;
}

function posixCandidates(hasCLT) {
  const home = os.homedir(), out = new Set();
  const bins = new Set(['/usr/bin', '/usr/local/bin', '/opt/homebrew/bin', '/home/linuxbrew/.linuxbrew/bin',
    path.join(home, '.local', 'bin'), ...(process.env.PATH || '').split(':')]);
  for (const d of bins) {
    if (!d) continue;
    if (IS_MAC && d === '/usr/bin' && !hasCLT) continue; // the Xcode stub would pop up an installer dialog
    for (const n of listDir(d)) {
      if (/^python\d*(\.\d+)?$/.test(n)) { const p = path.join(d, n); if (isExec(p)) out.add(p); }
    }
  }
  addDirs(out, path.join(home, '.pyenv', 'versions'), /./, path.join('bin', 'python'));
  addDirs(out, '/Library/Frameworks/Python.framework/Versions', /^\d/, path.join('bin', 'python3'));
  for (const base of [home, '/opt', '/usr/local', '/opt/homebrew/Caskroom', '/root']) addDirs(out, base, /(ana|mini)conda/i, path.join('bin', 'python'));
  if (isExec('/opt/conda/bin/python')) out.add('/opt/conda/bin/python');
  return out;
}

async function pyLauncher() {
  if (!IS_WIN) return [];
  const r = await capture('py', ['-0p'], { timeout: 20000 });
  const list = [];
  for (const line of r.out.split(/\r?\n/)) {
    const m = line.match(/^\s*(-V:\S+|-\d+(?:\.\d+)?\S*)\s+(\*)?\s*([A-Za-z]:\\.+?python\.exe)\s*$/i);
    if (!m) continue;
    let arg = m[1];
    const core = arg.match(/^-V:(\d+\.\d+)(?:-\d+)?$/);
    if (core) arg = '-' + core[1];
    else { const old = arg.match(/^-(\d+\.\d+)(?:-\d+)?$/); if (old) arg = '-' + old[1]; }
    list.push({ arg, isDefault: !!m[2], exe: m[3] });
  }
  return list;
}

function describe(exe) {
  const p = exe.toLowerCase();
  if (p.includes('conda')) {
    const n = p.includes('anaconda') ? 'Anaconda' : p.includes('miniconda') ? 'Miniconda' : 'Conda';
    return { kind: 'conda', label: n };
  }
  if (IS_WIN && p.includes('\\scoop\\')) return { kind: 'scoop', label: 'Python' };
  if (/[\\/]\.pyenv[\\/]/.test(p)) return { kind: 'pyenv', label: 'Python' };
  if (/homebrew|linuxbrew|[\\/]cellar[\\/]/.test(p)) return { kind: 'brew', label: 'Python' };
  return { kind: 'system', label: 'Python' };
}

async function fetchLatest() {
  log('Checking python.org for the latest releases ...');
  const html = await httpGet(FTP);
  const by = {};
  for (const m of html.matchAll(/href="(\d+)\.(\d+)\.(\d+)\/"/g)) {
    if (+m[1] === 3 && +m[2] >= 8) (by[m[2]] = by[m[2]] || []).push(+m[3]);
  }
  const latest = {};
  await Promise.all(Object.entries(by).map(async ([mn, ps]) => {
    for (const p of ps.sort((a, b) => b - a).slice(0, 6)) {
      const v = `3.${mn}.${p}`;
      const file = IS_WIN ? `python-${v}-amd64.exe` : `Python-${v}.tgz`;
      if (await head(`${FTP}${v}/${file}`)) { latest['3.' + mn] = v; break; }
    }
  }));
  return latest;
}

const PROBE = "import sys,struct,os,sysconfig;sys.stdout.write(sys.version.split()[0]+' '+str(struct.calcsize('P')*8)+' '+('1' if os.path.exists(os.path.join(sysconfig.get_path('stdlib'),'EXTERNALLY-MANAGED')) else '0'))";

function posixRunCmd(version, key) {
  const [maj, min] = vparts(version);
  for (const n of [`python${maj}.${min}`, `python${maj}`, 'python']) {
    const hit = findInPath(n)[0];
    if (hit && keyOf(hit) === key) return n;
  }
  return null;
}

async function scan(full = true) {
  await refreshManagers();
  log('=== Scanning installed Python versions ===', 'ok');
  let hasCLT = true;
  if (IS_MAC) hasCLT = (await capture('xcode-select', ['-p'], { timeout: 10000 })).code === 0;
  const [launcher, sets] = await Promise.all([pyLauncher(), loadPathSets()]);
  let whereList = await whereAll('python');
  if (!whereList.length && !IS_WIN) whereList = await whereAll('python3');

  const cand = new Set(IS_WIN ? winCandidates() : posixCandidates(hasCLT));
  for (const l of launcher) cand.add(l.exe);
  const byKey = new Map();
  for (const p of cand) {
    if (/WindowsApps/i.test(p) || !fs.existsSync(p)) continue;
    const k = keyOf(p);
    if (!byKey.has(k)) byKey.set(k, p);
  }
  const launcherByKey = new Map();
  for (const l of launcher) launcherByKey.set(keyOf(l.exe), l);

  const found = await Promise.all([...byKey.entries()].map(async ([k, exe]) => {
    const r = await capture(exe, ['-c', PROBE], { timeout: 20000 });
    const m = r.out.trim().match(/^(\d+\.\d+\.\d+\S*)\s+(\d+)\s+([01])$/);
    return m ? { k, exe, version: m[1], arch: m[2], managed: m[3] === '1' } : null;
  }));

  // which python wins `python` on PATH?
  let defKey = null, stub = false;
  const first = whereList[0];
  if (first) {
    if (/WindowsApps/i.test(first)) stub = true;
    else {
      defKey = keyOf(first);
      if (!byKey.has(defKey) && IS_WIN) {
        try {
          const shim = fs.readFileSync(first.replace(/\.exe$/i, '.shim'), 'utf8');
          const m = shim.match(/^path\s*=\s*"?(.+?)"?\s*$/m);
          if (m) defKey = keyOf(m[1]);
        } catch {}
      }
    }
  }
  state.warnings = [];
  if (stub) state.warnings.push('`python` currently resolves to the Microsoft Store stub (WindowsApps). Turn it off in Settings → Apps → Advanced app settings → App execution aliases, or put a real Python earlier in PATH.');
  else if (!first) state.warnings.push(IS_WIN
    ? '`python` was not found on PATH. Use the `py` launcher, or add a Python to PATH below.'
    : '`python` was not found on PATH (only `python3` may exist). Use the python3.x command shown in the quick tips.');

  const shimsDir = IS_WIN ? path.join(scoopRoot(), 'shims') : path.join(os.homedir(), '.pyenv', 'shims');
  const old = state.pythons;
  const next = new Map();
  for (const f of found.filter(Boolean)) {
    const { kind, label } = describe(f.exe);
    const dir = path.dirname(f.exe);
    const scripts = IS_WIN ? path.join(dir, 'Scripts') : dir;
    const l = launcherByKey.get(f.k);
    const py = pathScope(sets, dir);
    const info = {
      key: f.k, exe: f.exe, dir, scriptsDir: scripts, version: f.version, arch: f.arch, kind, label,
      launcher: l ? l.arg : null, isPyDefault: !!(l && l.isDefault), isDefault: f.k === defKey,
      externallyManaged: f.managed,
      path: {
        python: py,
        scripts: IS_WIN ? pathScope(sets, scripts) : py,
        shims: (kind === 'scoop' || kind === 'pyenv') ? pathScope(sets, shimsDir) : null,
      },
      pkgs: [], outdated: {}, checked: false, pipMissing: false,
    };
    info.runCmd = IS_WIN ? (l ? `py ${l.arg}` : (info.isDefault ? 'python' : null)) : posixRunCmd(f.version, f.k);
    const o = old.get(f.k);
    if (o && o.version === f.version) Object.assign(info, { pkgs: o.pkgs, outdated: o.outdated, checked: o.checked, pipMissing: o.pipMissing });
    next.set(f.k, info);
  }
  state.pythons = next;
  log(`Found ${next.size} install(s).`);

  if (full || !Object.keys(state.latest).length) {
    try { state.latest = await fetchLatest(); } catch (e) { log('Could not reach python.org: ' + e.message, 'err'); }
  }
  emit('state', publicState());
  for (const p of sortedPythons()) {
    if (full || !p.checked) { await checkPackages(p.key); emit('state', publicState()); }
  }
  log('=== Check finished ===', 'ok');
}

async function checkPackages(key) {
  const info = state.pythons.get(key);
  if (!info) return;
  const base = ['-m', 'pip', 'list', '--disable-pip-version-check', '--format=json'];
  const a = await capture(info.exe, base);
  let pkgs = [], outdated = {};
  try { pkgs = JSON.parse(a.out); info.pipMissing = false; }
  catch { info.pipMissing = true; log(`${info.label} ${info.version}: could not list packages (pip missing?)`, 'err'); }
  if (!info.pipMissing) {
    const b = await capture(info.exe, [...base, '--outdated']);
    try { for (const p of JSON.parse(b.out)) outdated[p.name.toLowerCase()] = p.latest_version; } catch {}
  }
  Object.assign(info, { pkgs, outdated, checked: true });
  log(`${info.label} ${info.version}: ${pkgs.length} packages, ${Object.keys(outdated).length} need update`);
}

/* ------------------------------------------------------------------ */
/* listing installable items                                           */
/* ------------------------------------------------------------------ */
async function listItems(cat, mgr) {
  if (mgr === 'winget') return listWinget(cat);
  if (mgr === 'scoop') return listScoop(cat);
  if (mgr === 'brew') return listBrew(cat);
  if (mgr === 'pyenv') return listPyenv(cat);
  return listDirect(cat);
}

async function listWinget(cat) {
  const w = (state.managers.winget || {}).path;
  if (!w) throw new Error('winget is not installed');
  let query, rx, fallback;
  if (cat === 'python') {
    query = 'Python.Python'; rx = /\b(Python\.Python\.\d[\d.]*)\b/g;
    fallback = [...Array(8)].map((_, i) => `Python.Python.3.${14 - i}`).concat('Python.Python.2');
  } else {
    query = 'conda'; rx = /\b([A-Za-z0-9]+\.(?:Ana|Mini)conda\w*)\b/g;
    fallback = ['Anaconda.Anaconda3', 'Anaconda.Miniconda3'];
  }
  log(`> winget search ${query}`, 'cmd');
  const r = await capture(w, ['search', query, '--source', 'winget', '--accept-source-agreements']);
  const keep = (i) => cat === 'anaconda' ? !/miniconda/i.test(i) : cat === 'miniconda' ? /miniconda/i.test(i) : true;
  let ids = [...new Set([...r.out.matchAll(rx)].map((m) => m[1]))].filter(keep).sort(natCmp);
  if (!ids.length) ids = fallback.filter(keep);
  return ids.map((id) => ({ label: id, id }));
}

async function wingetVersions(id) {
  const w = (state.managers.winget || {}).path;
  if (!w) return [];
  const r = await capture(w, ['show', '--id', id, '--versions', '--source', 'winget', '--accept-source-agreements']);
  return r.out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^\d[\w.\-+]*$/.test(l));
}

async function listScoop(cat) {
  if (!(state.managers.scoop || {}).path) throw new Error('scoop is not installed');
  let cands;
  if (cat === 'python') {
    cands = [['python', 'Main', 'main']];
    for (const n of ['27', '35', '36', '37', '38', '39', '310', '311', '312', '313', '314', '315']) cands.push([`python${n}`, 'Versions', 'versions']);
  } else if (cat === 'anaconda') cands = [['anaconda3', 'Extras', 'extras']];
  else cands = [['miniconda3', 'Extras', 'extras']];
  const res = await Promise.all(cands.map(async ([name, repo, bucket]) => {
    try {
      const j = JSON.parse(await httpGet(`https://raw.githubusercontent.com/ScoopInstaller/${repo}/master/bucket/${name}.json`));
      return { label: `${name.padEnd(12)} ${j.version}   [${bucket} bucket]`, name, bucket, version: j.version };
    } catch { return null; }
  }));
  return res.filter(Boolean).sort((a, b) => natCmp(a.name, b.name));
}

async function listBrew(cat) {
  if (cat !== 'python') throw new Error('Use "Direct download" for Anaconda / Miniconda.');
  const b = (state.managers.brew || {}).path;
  if (!b) throw new Error('Homebrew is not installed');
  log('> brew search --formulae /^python@/', 'cmd');
  const r = await capture(b, ['search', '--formulae', '/^python@/']);
  let names = [...new Set([...r.out.matchAll(/^(python@\d+\.\d+)\s*$/gm)].map((m) => m[1]))];
  if (!names.length) names = [...Array(6)].map((_, i) => `python@3.${14 - i}`);
  names.sort(natCmp);
  return names.map((n) => ({ label: n, name: n }));
}

async function listPyenv(cat) {
  if (cat !== 'python') throw new Error('Use "Direct download" for Anaconda / Miniconda.');
  const p = (state.managers.pyenv || {}).path;
  if (!p) throw new Error('pyenv is not installed');
  log('> pyenv install --list', 'cmd');
  const r = await capture(p, ['install', '--list']);
  const vers = [...new Set(r.out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^\d+\.\d+\.\d+$/.test(l)))]
    .filter((v) => { const x = vparts(v); return x[0] === 3 || (x[0] === 2 && x[1] >= 7); }).sort(natCmp);
  return vers.map((v) => ({ label: `Python ${v}`, version: v }));
}

function condaTag() {
  if (IS_WIN) return { tag: 'Windows-x86_64', ext: 'exe' };
  if (IS_MAC) return { tag: process.arch === 'arm64' ? 'MacOSX-arm64' : 'MacOSX-x86_64', ext: 'sh' };
  return { tag: process.arch === 'arm64' ? 'Linux-aarch64' : 'Linux-x86_64', ext: 'sh' };
}

async function listDirect(cat) {
  if (cat === 'python') {
    if (!IS_WIN) throw new Error('Direct Python installers are Windows-only here. Use Homebrew or pyenv.');
    const html = await cachedGet(FTP);
    const vers = [...new Set([...html.matchAll(/href="(\d+\.\d+(?:\.\d+)?)\/"/g)].map((m) => m[1]))]
      .filter((v) => { const p = vparts(v); return p[0] === 3 || (p[0] === 2 && p[1] >= 7); })
      .sort(natCmp);
    return vers.map((v) => ({ label: `Python ${v}`, version: v }));
  }
  const { tag, ext } = condaTag();
  const base = cat === 'anaconda' ? ANACONDA : MINICONDA;
  const stem = cat === 'anaconda' ? 'Anaconda[23]' : 'Miniconda[23]';
  const rx = new RegExp(`href="(${stem}-[^"/]+-${tag}\\.${ext})"`, 'g');
  let names = [...new Set([...(await cachedGet(base)).matchAll(rx)].map((m) => m[1]))].sort(natCmp);
  if (!names.length) names = [`${cat === 'anaconda' ? 'Anaconda3-2024.10-1' : 'Miniconda3-latest'}-${tag}.${ext}`];
  return names.map((n) => ({ label: n, file: n, base }));
}

/* ------------------------------------------------------------------ */
/* plans (nothing runs until the user confirms)                        */
/* ------------------------------------------------------------------ */
const plans = new Map();
function stepDisplay(s) {
  if (s.display) return s.display;
  if (s.type === 'exec') return [s.file, ...s.args].map(q).join(' ');
  if (s.type === 'ps') return 'powershell -Command  ' + s.script;
  if (s.type === 'download') return `Download  ${s.url}\n     →  ${s.dest}`;
  if (s.type === 'append') return `echo '${s.line}' >> ${s.file}`;
  return s.title;
}
function newPlan(title, steps, notes = []) {
  const id = crypto.randomUUID();
  steps.forEach((s) => (s.display = stepDisplay(s)));
  plans.set(id, { id, title, steps, notes });
  if (plans.size > 50) plans.delete(plans.keys().next().value);
  return { id: steps.length ? id : null, title, notes, steps: steps.map((s) => ({ title: s.title, display: s.display })) };
}
const exec = (title, file, args, extra = {}) => ({ title, type: 'exec', file, args, ...extra });
const getInfo = (key) => { const i = state.pythons.get(key); if (!i) throw new Error('Unknown Python install - rescan first.'); return i; };
const mgrPath = (name) => { const p = (state.managers[name] || {}).path; if (!p) throw new Error(`${name} is not installed`); return p; };
const scoopPath = () => mgrPath('scoop');
const wingetPath = () => mgrPath('winget');

function condaExe(info) {
  const root = path.dirname(info.exe);
  const rels = IS_WIN ? ['Scripts\\conda.exe', 'condabin\\conda.bat', 'Library\\bin\\conda.bat'] : ['conda', path.join('..', 'condabin', 'conda')];
  for (const rel of rels) { const p = path.join(root, rel); if (fs.existsSync(p)) return p; }
  return null;
}

async function directPythonSteps(version, { addToPath = false } = {}) {
  let listing;
  try { listing = await httpGet(`${FTP}${version}/`); }
  catch (e) { throw new Error(`Cannot read python.org listing for ${version}: ${e.message}`); }
  const cands = [[`python-${version}-amd64.exe`, 'exe'], [`python-${version}.amd64.msi`, 'msi'], [`python-${version}-amd64.msi`, 'msi'], [`python-${version}.msi`, 'msi']];
  const hit = cands.find(([n]) => listing.includes(`href="${n}"`));
  if (!hit) throw new Error(`No 64-bit Windows installer is published for Python ${version} (pre-release or source-only).`);
  const [name, kind] = hit;
  const dest = path.join(os.tmpdir(), name);
  const steps = [{ title: `Download Python ${version} installer`, type: 'download', url: `${FTP}${version}/${name}`, dest }];
  if (kind === 'exe') {
    steps.push(exec(`Install Python ${version} (current user)`, dest,
      ['/passive', 'InstallAllUsers=0', `PrependPath=${addToPath ? 1 : 0}`, 'Include_test=0'], { okCodes: [0, 3010] }));
  } else {
    steps.push(exec(`Install Python ${version}`, 'msiexec', ['/i', dest, '/passive'], { okCodes: [0, 3010] }));
  }
  return steps;
}

async function coreSteps(info) {
  if (info.kind === 'conda') return { steps: [], note: `${info.label}: the core is managed by conda - use "Update pip + packages" (runs conda update --all).` };
  if (info.version.startsWith('2.')) return { steps: [], note: 'Python 2.7 is end-of-life; 2.7.18 is the final release.' };
  const target = state.latest[minorOf(info.version)];
  if (!IS_WIN) {
    if (info.kind === 'brew') {
      const m = info.key.match(/python@(\d+\.\d+)/);
      const formula = m ? `python@${m[1]}` : 'python';
      return { steps: [exec(`Upgrade ${formula} with Homebrew`, mgrPath('brew'), ['upgrade', formula])] };
    }
    if (info.kind === 'pyenv') {
      if (!target || cmpV(target, info.version) <= 0) return { steps: [], note: `Python ${info.version} is already the newest ${minorOf(info.version)}.x release.` };
      return { steps: [exec(`Install Python ${target} with pyenv (side by side)`, mgrPath('pyenv'), ['install', '-s', target])],
        notes: [] , note: 'pyenv installs the new patch next to the old one; the old version stays until you uninstall it.' };
    }
    return { steps: [], note: 'This Python belongs to your operating system or the python.org installer. Update it with your system package manager (for example: sudo apt install --only-upgrade python3) or the python.org installer.' };
  }
  if (!target || cmpV(target, info.version) <= 0) return { steps: [], note: `Python ${info.version} is already the newest ${minorOf(info.version)}.x release.` };
  if (info.kind === 'scoop') {
    const m = info.exe.match(/\\apps\\([^\\]+)\\/i);
    if (m && (state.managers.scoop || {}).path) return { steps: [exec(`Update ${m[1]} with scoop (${info.version} → ${target})`, scoopPath(), ['update', m[1]])] };
  }
  const steps = await directPythonSteps(target);
  steps[0].title = `Download Python ${target} (replaces ${info.version})`;
  return { steps };
}

async function pkgSteps(info, only) {
  const steps = [];
  if (info.kind === 'conda' && !only) {
    const c = condaExe(info);
    if (!c) return { steps: [], note: 'conda executable not found for this install.' };
    return { steps: [exec(`conda update all packages (${info.label} ${info.version})`, c, ['update', '-n', 'base', '--all', '-y'])] };
  }
  if (info.externallyManaged) {
    return { steps: [], note: 'This Python is managed by your operating system (PEP 668), so pip is not allowed to change it. Create a virtual environment instead:  python3 -m venv .venv  - or use pipx for command-line tools.' };
  }
  const probe = await capture(info.exe, ['-m', 'pip', '--version']);
  if (probe.code !== 0) steps.push(exec('Install pip (ensurepip)', info.exe, ['-m', 'ensurepip', '--upgrade']));
  if (!only) steps.push(exec('Upgrade pip', info.exe, ['-m', 'pip', 'install', '--upgrade', 'pip', '--disable-pip-version-check']));
  let names = info.pkgs.filter((p) => info.outdated[p.name.toLowerCase()] && p.name.toLowerCase() !== 'pip').map((p) => p.name);
  if (only) names = [only];
  if (names.length) steps.push(exec(`Upgrade ${names.length} package(s)`, info.exe, ['-m', 'pip', 'install', '--upgrade', ...names, '--disable-pip-version-check']));
  return { steps, note: names.length ? '' : 'All packages are already up to date.' };
}

function pathAddScript(dirs) {
  const arr = dirs.map((d) => `'${d.replace(/'/g, "''")}'`).join(',');
  return "$k=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment',$true); " +
    "$cur=[string]$k.GetValue('Path','',[Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames); " +
    "$parts=@($cur.Split(';')|Where-Object{$_}); " +
    `foreach($d in ${arr}){ if(-not ($parts | Where-Object { $_.TrimEnd('\\') -ieq $d.TrimEnd('\\') })){ $parts+=$d } }; ` +
    "$k.SetValue('Path',($parts -join ';'),[Microsoft.Win32.RegistryValueKind]::ExpandString); $k.Close(); " +
    "[Environment]::SetEnvironmentVariable('PM_TOUCH','1','User'); [Environment]::SetEnvironmentVariable('PM_TOUCH',$null,'User'); " +
    "Write-Output 'User PATH updated. Open a NEW terminal to use it.'";
}
function shellRc() {
  const sh = process.env.SHELL || '';
  return path.join(os.homedir(), sh.includes('zsh') || (IS_MAC && !sh.includes('bash')) ? '.zshrc' : '.bashrc');
}

function scoopInstallScript() {
  return state.admin
    ? 'Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force; iex "& {$(irm get.scoop.sh)} -RunAsAdmin"'
    : 'Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force; Invoke-RestMethod -Uri https://get.scoop.sh | Invoke-Expression';
}
const wingetDirectScript = () =>
  "$ErrorActionPreference='Stop'; $t=Join-Path $env:TEMP 'wg'; New-Item -ItemType Directory -Force $t | Out-Null; " +
  'Invoke-WebRequest https://aka.ms/getwinget -OutFile "$t\\winget.msixbundle" -UseBasicParsing; ' +
  'Invoke-WebRequest https://aka.ms/Microsoft.VCLibs.x64.14.00.Desktop.appx -OutFile "$t\\vclibs.appx" -UseBasicParsing; ' +
  'Invoke-WebRequest https://github.com/microsoft/microsoft-ui-xaml/releases/download/v2.8.6/Microsoft.UI.Xaml.2.8.x64.appx -OutFile "$t\\xaml.appx" -UseBasicParsing; ' +
  'Add-AppxPackage -Path "$t\\winget.msixbundle" -DependencyPath "$t\\vclibs.appx","$t\\xaml.appx"; Write-Output "App Installer installed."';

const SAFE_TOKEN = /^[\w.\-\[\]=<>!~,@:\/\\+*]+$/;

async function buildPlan(b) {
  switch (b.action) {
    case 'core': {
      const info = getInfo(b.key);
      const { steps, note } = await coreSteps(info);
      return newPlan(`Update core of ${info.label} ${info.version}`, steps, note ? [note] : []);
    }
    case 'pkgs': {
      const info = getInfo(b.key);
      const { steps, note } = await pkgSteps(info, b.only);
      return newPlan(b.only ? `Update package ${b.only}` : `Update pip + packages of ${info.label} ${info.version}`, steps, note ? [note] : []);
    }
    case 'all': {
      const steps = [];
      for (const info of sortedPythons()) {
        const c = await coreSteps(info);
        c.steps.forEach((s) => { s.title = `[${info.version}] ${s.title}`; steps.push(s); });
      }
      for (const info of sortedPythons()) {
        const p = await pkgSteps(info);
        p.steps.forEach((s) => { s.title = `[${info.label} ${info.version}] ${s.title}`; steps.push(s); });
      }
      return newPlan('Update EVERYTHING (cores, pip, packages)', steps,
        ['Package lists are based on the last check. Run "Scan / Check all" first for fresh results.']);
    }
    case 'path': {
      const info = getInfo(b.key);
      if (!IS_WIN) {
        if (info.path.python || info.path.shims) return newPlan('Add to PATH', [], ['Already on PATH.']);
        const rc = shellRc(), line = `export PATH="$PATH:${info.dir}"`;
        return newPlan(`Add ${info.label} ${info.version} to PATH`,
          [{ title: `Append one line to ${rc}`, type: 'append', file: rc, line }],
          ['The folder is appended, so your current default python does not change.', `Open a new terminal (or run: source ${rc}) to use it.`]);
      }
      const dirs = [];
      if (!info.path.python) dirs.push(info.dir);
      if (!info.path.scripts && fs.existsSync(info.scriptsDir)) dirs.push(info.scriptsDir);
      if (!dirs.length) return newPlan('Add to PATH', [], ['Everything is already on PATH.']);
      return newPlan(`Add ${info.label} ${info.version} to the user PATH`,
        [{ title: 'Append folders to the User PATH (registry, REG_EXPAND_SZ kept)', type: 'ps', script: pathAddScript(dirs) }],
        ['Only your user PATH is changed (no admin needed). Folders are appended, so the current default `python` does not change.',
         'Already-open terminals must be restarted to see the change.']);
    }
    case 'pip': {
      const info = getInfo(b.key);
      const args = Array.isArray(b.args) ? b.args.map(String) : [];
      if (!['install', 'uninstall', 'list', 'show', 'freeze', 'check'].includes(args[0])) throw new Error('Unsupported pip command.');
      if (!args.every((a) => SAFE_TOKEN.test(a))) throw new Error('Package names contain unsupported characters.');
      if (info.externallyManaged && ['install', 'uninstall'].includes(args[0])) {
        throw new Error('This Python is managed by your OS (PEP 668): pip may not change it. Use a virtual environment (python3 -m venv .venv).');
      }
      return newPlan(`pip ${args.join(' ')}  (${info.label} ${info.version})`, [exec(`pip ${args.join(' ')}`, info.exe, ['-m', 'pip', ...args, '--disable-pip-version-check'])]);
    }
    case 'manager': return managerPlan(b);
    case 'install': return installPlan(b);
    default: throw new Error('Unknown action');
  }
}

async function managerPlan(b) {
  if (!IS_WIN) {
    throw new Error(b.name === 'brew'
      ? 'Install Homebrew from https://brew.sh (its installer needs an interactive terminal).'
      : 'Install pyenv from https://github.com/pyenv/pyenv#installation');
  }
  if (b.name === 'scoop') {
    return newPlan('Install scoop', [{ title: 'Install scoop (current user)', type: 'ps', script: scoopInstallScript() }],
      [state.admin ? 'Running as administrator - scoop\'s -RunAsAdmin installer mode is used.' : 'Installs into your user profile (no admin needed).']);
  }
  if (b.method === 'scoop') {
    const steps = [];
    if (!(state.managers.scoop || {}).path) steps.push({ title: 'Install scoop first', type: 'ps', script: scoopInstallScript() });
    steps.push(exec('Install winget with scoop', (state.managers.scoop || {}).path || path.join(scoopRoot(), 'shims', 'scoop.cmd'), ['install', 'winget']));
    return newPlan('Install winget via scoop', steps);
  }
  return newPlan('Install winget (Microsoft App Installer)',
    [{ title: 'Download + install App Installer (winget)', type: 'ps', script: wingetDirectScript() }],
    ['Needs Windows 10 1809 or newer. The Microsoft VCLibs and UI.Xaml dependencies are installed with it.']);
}

async function installPlan(b) {
  const { cat, mgr, ref, version, addToPath } = b;
  const title = `Install ${ref.label.trim()} via ${mgr}`;
  if (mgr === 'winget') {
    const args = ['install', '--id', ref.id, '-e', '--source', 'winget', '--accept-package-agreements', '--accept-source-agreements'];
    if (version) args.push('--version', version);
    return newPlan(title, [exec(`winget install ${ref.id}${version ? ' ' + version : ''}`, wingetPath(), args)], ['A Windows UAC prompt may appear.']);
  }
  if (mgr === 'scoop') {
    const s = scoopPath(), steps = [];
    if (!(await whereFirst('git'))) steps.push(exec('Install git (needed for scoop buckets)', s, ['install', 'git']));
    const bl = (await capture(s, ['bucket', 'list'])).out.toLowerCase();
    if (ref.bucket && ref.bucket !== 'main' && !new RegExp('\\b' + ref.bucket + '\\b').test(bl)) steps.push(exec(`Add scoop bucket "${ref.bucket}"`, s, ['bucket', 'add', ref.bucket]));
    steps.push(exec(`scoop install ${ref.name}`, s, ['install', ref.name]));
    return newPlan(title, steps);
  }
  if (mgr === 'brew') return newPlan(title, [exec(`brew install ${ref.name}`, mgrPath('brew'), ['install', ref.name])], ['Homebrew installs it next to your other Pythons.']);
  if (mgr === 'pyenv') {
    return newPlan(title, [exec(`pyenv install ${ref.version}`, mgrPath('pyenv'), ['install', '-s', ref.version])],
      ['pyenv compiles Python from source: this can take several minutes and needs the usual build dependencies.']);
  }
  // direct download
  if (cat === 'python') {
    if (!IS_WIN) throw new Error('Direct Python installers are Windows-only here. Use Homebrew or pyenv.');
    const steps = await directPythonSteps(ref.version, { addToPath: !!addToPath });
    return newPlan(title, steps, ['Installs for the current user only - no admin needed.', addToPath ? 'The installer will also add this Python to your PATH.' : 'PATH is not modified.']);
  }
  const name = ref.file;
  const dest = path.join(os.tmpdir(), name);
  const target = path.join(os.homedir(), name.replace(/-(?:Windows|MacOSX|Linux)-[\w]+\.(?:exe|sh)$/, ''));
  const install = IS_WIN
    ? exec('Silent install (can take several minutes)', dest, ['/InstallationType=JustMe', '/RegisterPython=0', '/AddToPath=0', '/S', `/D=${target}`], { verbatim: true })
    : exec('Silent install (can take several minutes)', 'bash', [dest, '-b', '-p', target]);
  return newPlan(title, [{ title: `Download ${name}`, type: 'download', url: ref.base + name, dest }, install],
    [`Installs into ${target}.`, IS_WIN ? 'The silent installer shows no progress bar - please wait.' : 'PATH and shell startup files are not modified.']);
}

async function runStep(s) {
  if (s.type === 'exec') return stream(s.file, s.args, { verbatim: s.verbatim, display: s.display, okCodes: s.okCodes });
  if (s.type === 'ps') return runPs(s.script);
  if (s.type === 'append') {
    try {
      const cur = fs.existsSync(s.file) ? fs.readFileSync(s.file, 'utf8') : '';
      if (cur.includes(s.line)) log('Line is already present - nothing to do.', 'ok');
      else { fs.appendFileSync(s.file, `\n# added by Python Version Manager\n${s.line}\n`); log(`Appended to ${s.file}`, 'ok'); }
      return 0;
    } catch (e) { log('Could not write ' + s.file + ': ' + e.message, 'err'); return 1; }
  }
  if (s.type === 'download') {
    log('Downloading ' + s.url, 'cmd');
    try { await download(s.url, s.dest); log('Saved to ' + s.dest, 'ok'); return 0; }
    catch (e) { log('Download failed: ' + e.message, 'err'); return 1; }
  }
  return 1;
}

async function executePlan(plan) {
  log(`=== ${plan.title} ===`, 'ok');
  for (const [i, s] of plan.steps.entries()) {
    log(`── Step ${i + 1}/${plan.steps.length}: ${s.title}`, 'ok');
    const rc = await runStep(s);
    if (rc !== 0) { log('Stopped: a step failed - see output above.', 'err'); break; }
  }
  await scan(false);
}

/* ------------------------------------------------------------------ */
/* HTTP server                                                         */
/* ------------------------------------------------------------------ */
const json = (res, obj, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
const allowed = (req) => {
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return false;
  const o = req.headers.origin;
  return !o || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o);
};
function readBody(req) {
  return new Promise((resolve, reject) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 1e6) { reject(new Error('Body too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(e); } });
  });
}
function openFolder(info) {
  if (IS_WIN) spawn('explorer.exe', [`/select,${info.exe}`], { detached: true, stdio: 'ignore' }).unref();
  else if (IS_MAC) spawn('open', ['-R', info.exe], { detached: true, stdio: 'ignore' }).unref();
  else spawn('xdg-open', [info.dir], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
}

const server = http.createServer(async (req, res) => {
  try {
    if (!allowed(req)) { res.writeHead(403); return res.end('Forbidden'); }
    const url = new URL(req.url, `http://${HOST}`);

    if (req.method === 'GET') {
      if (url.pathname === '/' || url.pathname === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
      }
      if (url.pathname === '/api/state') return json(res, publicState());
      if (url.pathname === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(`event: backlog\ndata: ${JSON.stringify(logBuf)}\n\n`);
        res.write(`event: state\ndata: ${JSON.stringify(publicState())}\n\n`);
        clients.add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 20000);
        req.on('close', () => { clearInterval(ping); clients.delete(res); });
        return;
      }
      if (url.pathname === '/api/list') {
        try { return json(res, { items: await listItems(url.searchParams.get('cat'), url.searchParams.get('mgr')) }); }
        catch (e) { return json(res, { error: e.message }, 500); }
      }
      if (url.pathname === '/api/winget-versions') return json(res, { versions: await wingetVersions(url.searchParams.get('id') || '') });
      res.writeHead(404); return res.end('Not found');
    }

    if (req.method === 'POST') {
      if (req.headers['x-pm'] !== '1') { res.writeHead(403); return res.end('Forbidden'); }
      const body = await readBody(req);
      switch (url.pathname) {
        case '/api/scan':
          if (state.busy) return json(res, { error: 'Busy: ' + state.task }, 409);
          withTask('Scanning', () => scan(body.full !== false));
          return json(res, { ok: true });
        case '/api/check':
          if (state.busy) return json(res, { error: 'Busy: ' + state.task }, 409);
          withTask('Checking packages', () => checkPackages(body.key));
          return json(res, { ok: true });
        case '/api/plan':
          try { return json(res, await buildPlan(body)); }
          catch (e) { return json(res, { error: e.message }, 400); }
        case '/api/execute': {
          const plan = plans.get(body.id);
          if (!plan) return json(res, { error: 'Plan expired - please review the command again.' }, 404);
          if (state.busy) return json(res, { error: 'Busy: ' + state.task }, 409);
          plans.delete(body.id);
          withTask(plan.title, () => executePlan(plan));
          return json(res, { ok: true });
        }
        case '/api/open': openFolder(getInfo(body.key)); return json(res, { ok: true });
        default: res.writeHead(404); return res.end('Not found');
      }
    }
    res.writeHead(405); res.end();
  } catch (e) {
    json(res, { error: e.message }, 500);
  }
});

function openBrowser(url) {
  try {
    if (IS_WIN) spawn('cmd', ['/c', 'start', '', url], { windowsHide: true, detached: true, stdio: 'ignore' }).unref();
    else spawn(IS_MAC ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  } catch {}
}

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`Python Version Manager running at ${url}   (Ctrl+C to stop)`);
  if (!NO_OPEN) openBrowser(url);
  withTask('Scanning', () => scan(true));
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE'
    ? `Port ${PORT} is already in use. Start with another port:  npm start -- --port=8800   (or set PORT=8800)`
    : e);
  process.exit(1);
});
