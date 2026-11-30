// HomeMenu — console-style home menu for Ryujinx (Electron)
"use strict";
const { app, BrowserWindow, protocol, dialog } = require("electron");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const os = require("os");
const { spawn, execFileSync } = require("child_process");

const HOME = os.homedir();
const XDG_CONFIG = process.env.XDG_CONFIG_HOME || path.join(HOME, ".config");
const XDG_DATA = process.env.XDG_DATA_HOME || path.join(HOME, ".local/share");
const XDG_CACHE = process.env.XDG_CACHE_HOME || path.join(HOME, ".cache");
const CACHE = path.join(XDG_CACHE, "menu-switch/icons");
const CONF = path.join(XDG_CONFIG, "menu-switch/config.json");
const FONDOS = path.join(XDG_DATA, "menu-switch/fondos");
const AUTOSTART = path.join(XDG_CONFIG, "autostart/homemenu.desktop");
const EXTS = new Set([".nsp", ".xci", ".nro", ".nsz", ".xcz"]);
const ID_RE = /\[([0-9A-Fa-f]{16})\]/;
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
const FLATPAKS = ["io.github.ryubing.Ryujinx", "org.ryujinx.Ryujinx"];

let win = null;
const state = { proc: null, title: null, started: 0, error: null };

/* ---------------- Ajustes del usuario ---------------- */
function readJsonSync(p, def) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return def; } }
async function readJson(p, def) { try { return JSON.parse(await fsp.readFile(p, "utf8")); } catch (e) { return def; } }
const settings = () => Object.assign({ ryuBin: "", ryuDir: "", extraDirs: [], fullscreen: true }, (readJsonSync(CONF, {}) || {}).settings || {});
const exists = p => { try { fs.accessSync(p); return true; } catch (e) { return false; } };

/* ---------------- Encontrar Ryujinx ---------------- */
function flatpakInstalled(id) {
  return exists(`/var/lib/flatpak/app/${id}`) || exists(path.join(HOME, `.local/share/flatpak/app/${id}`));
}
function findRyujinx() {
  if (process.env.RYU_BIN) return process.env.RYU_BIN;
  const s = settings();
  if (s.ryuBin && (s.ryuBin.startsWith("flatpak:") || exists(s.ryuBin))) return s.ryuBin;
  for (const dir of (process.env.PATH || "").split(":")) {
    for (const n of ["Ryujinx", "ryujinx", "Ryujinx.sh"]) {
      const p = path.join(dir, n);
      if (exists(p)) return p;
    }
  }
  for (const id of FLATPAKS) if (flatpakInstalled(id)) return "flatpak:" + id;
  // AppImages / carpetas sueltas habituales
  const places = ["Applications", "Aplicaciones", "AppImages", "Downloads", "Descargas", "Games", "Juegos", "Desktop", "Escritorio", ".local/bin", "opt"];
  for (const d of places.map(x => path.join(HOME, x)).concat(["/opt"])) {
    let ents = []; try { ents = fs.readdirSync(d); } catch (e) { continue; }
    for (const n of ents) {
      const p = path.join(d, n);
      if (/ryujinx.*\.appimage$/i.test(n)) return p;
      if (/^(publish|ryujinx)/i.test(n) && exists(path.join(p, "Ryujinx")) ) return path.join(p, "Ryujinx");
    }
  }
  return "";
}
function findRyuDir() {
  if (process.env.RYU_DIR) return process.env.RYU_DIR;
  const s = settings();
  if (s.ryuDir && exists(path.join(s.ryuDir, "Config.json"))) return s.ryuDir;
  const bin = findRyujinx();
  const cands = [];
  if (bin && !bin.startsWith("flatpak:")) cands.push(path.join(path.dirname(fs.realpathSync.native(bin)), "portable"));
  cands.push(path.join(XDG_CONFIG, "Ryujinx"));
  for (const id of FLATPAKS) cands.push(path.join(HOME, `.var/app/${id}/config/Ryujinx`));
  return cands.find(d => exists(path.join(d, "Config.json"))) || path.join(XDG_CONFIG, "Ryujinx");
}
function ryuSpawn(args) {
  const bin = findRyujinx();
  if (!bin) return null;
  let cmd = bin, a = args;
  if (bin.startsWith("flatpak:")) {
    const id = bin.slice(8);
    cmd = "flatpak"; a = ["run", `--filesystem=host:ro`, id, ...args];
  }
  const p = spawn(cmd, a, { detached: true, stdio: "ignore" });
  p.on("error", e => { state.error = String(e.message || e); });
  return p;
}
const isPlaying = () => state.proc !== null && state.proc.exitCode === null && state.proc.signalCode === null;

function startProc(args, title) {
  if (isPlaying()) return { ok: false, error: "busy" };
  state.error = null;
  const p = ryuSpawn(args);
  if (!p) return { ok: false, error: "notfound" };
  state.proc = p; state.title = title; state.started = Date.now();
  const wasFull = win ? win.isFullScreen() : true;
  if (win) setTimeout(() => { if (isPlaying()) win.hide(); }, 1500);   // el menú se esconde mientras juegas
  p.on("exit", () => {
    if (state.proc === p) { state.proc = null; state.title = null; }
    if (win) { win.show(); if (wasFull) win.setFullScreen(true); win.focus(); }
  });
  return { ok: true };
}
function stopGame() {
  const p = state.proc;
  if (!isPlaying()) return;
  try { process.kill(-p.pid, "SIGTERM"); } catch (e) { try { p.kill("SIGTERM"); } catch (e2) {} }
  setTimeout(() => { if (state.proc === p && isPlaying()) { try { process.kill(-p.pid, "SIGKILL"); } catch (e) {} } }, 8000);
}

/* ---------------- Leer el Title ID desde dentro del NSP ---------------- */
// Un NSP es un contenedor PFS0 sin cifrar; el ticket se llama <titleid><keygen>.tik
const idCache = new Map();
async function nspTitleId(file) {
  let st; try { st = await fsp.stat(file); } catch (e) { return null; }
  const ck = file + ":" + st.size + ":" + st.mtimeMs;
  if (idCache.has(ck)) return idCache.get(ck);
  let id = null, fh;
  try {
    fh = await fsp.open(file, "r");
    const head = Buffer.alloc(16); await fh.read(head, 0, 16, 0);
    if (head.toString("ascii", 0, 4) === "PFS0") {
      const n = head.readUInt32LE(4), strSize = head.readUInt32LE(8);
      if (n > 0 && n < 4096 && strSize < 1 << 20) {
        const buf = Buffer.alloc(n * 24 + strSize); await fh.read(buf, 0, buf.length, 16);
        const strTab = buf.subarray(n * 24);
        const entries = [];
        for (let i = 0; i < n; i++) {
          const o = i * 24, nameOff = buf.readUInt32LE(o + 16);
          const end = strTab.indexOf(0, nameOff);
          entries.push({ off: Number(buf.readBigUInt64LE(o)), size: Number(buf.readBigUInt64LE(o + 8)),
            name: strTab.toString("latin1", nameOff, end < 0 ? strTab.length : end) });
        }
        // 1) ticket: <titleid><keygen>.tik
        for (const e of entries) {
          const m = e.name.match(/^([0-9a-fA-F]{16})[0-9a-fA-F]{16}\.(tik|cert)$/);
          if (m) { id = m[1].toUpperCase(); break; }
        }
        // 2) sin ticket: el .cnmt.xml trae <Id>0x...</Id>
        const xml = !id && entries.find(e => e.name.endsWith(".cnmt.xml") && e.size < 1 << 20);
        if (xml) {
          const xb = Buffer.alloc(xml.size); await fh.read(xb, 0, xml.size, 16 + n * 24 + strSize + xml.off);
          const m = xb.toString("utf8").match(/<Id>0x([0-9a-fA-F]{16})<\/Id>/);
          if (m) id = m[1].toUpperCase();
        }
      }
    }
  } catch (e) {} finally { if (fh) await fh.close().catch(() => {}); }
  idCache.set(ck, id);
  return id;
}
// Juego base: los 13 bits bajos en 0 · Actualización: base + 0x800 · DLC: tiene el bit 0x1000
const kindOf = tid => {
  if (!tid) return "base";
  const low = parseInt(tid.slice(-4), 16) & 0x1fff;
  return low === 0 ? "base" : low === 0x800 ? "update" : "dlc";
};

/* ---------------- Juegos ---------------- */
function cleanName(stem) {
  return stem.replace(/\[[^\]]*\]|\([^)]*\)/g, "").replace(/[_.]+/g, " ").replace(/\s+/g, " ").trim() || stem;
}
async function walk(dir, out, depth = 0) {
  if (depth > 6) return;
  let ents; try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, out, depth + 1);
    else if (EXTS.has(path.extname(e.name).toLowerCase())) out.push(p);
  }
}
let gamesCache = { t: 0, list: [] };
// Nombres oficiales por Title ID (para juegos que Ryujinx aún no abrió)
const NAMES = path.join(XDG_CACHE, "menu-switch/names.json");
let names = null;
async function lookupNames(ids) {
  if (!names) names = await readJson(NAMES, {}) || {};
  const missing = ids.filter(id => !(id in names)).slice(0, 40);
  if (!missing.length) return;
  await Promise.all(missing.map(async id => {
    try {
      const r = await fetch(`https://api.nlib.cc/nx/${id}`, { headers: { "User-Agent": "homemenu/1.0" }, signal: AbortSignal.timeout(8000) });
      if (r.ok) { const d = await r.json(); if (d && d.name) names[id] = String(d.name); }
      else if (r.status === 404) names[id] = "";
    } catch (e) {}
  }));
  await fsp.mkdir(path.dirname(NAMES), { recursive: true });
  await fsp.writeFile(NAMES, JSON.stringify(names)).catch(() => {});
}
async function scanGames() {
  const ryuDir = findRyuDir();
  const cfg = await readJson(path.join(ryuDir, "Config.json"), {});
  const dirs = [...new Set([...(cfg.game_dirs || []), ...settings().extraDirs])];
  const files = [];
  for (const d of dirs) await walk(d, files);
  const found = new Map();
  for (const p of files) {
    const fn = path.basename(p), low = fn.toLowerCase(), ext = path.extname(low);
    const m = fn.match(ID_RE);
    let tid = m ? m[1].toUpperCase() : (ext === ".nsp" || ext === ".nsz") ? await nspTitleId(p) : null;
    if (tid && kindOf(tid) !== "base") continue;                     // actualizaciones y DLC fuera
    if (!tid && /\b(update|upd|dlc)\b|\[v[1-9]\d*\]/i.test(low)) continue;
    const key = tid || p;
    let size = 0; try { size = (await fsp.stat(p)).size; } catch (e) {}
    if (found.has(key) && found.get(key).size >= size) continue;
    const meta = tid ? await readJson(path.join(ryuDir, "games", tid.toLowerCase(), "gui/metadata.json"), {}) : {};
    found.set(key, { id: tid || "", key, path: p, size, title: (meta && meta.title) || "", fileTitle: cleanName(path.parse(fn).name),
      last_played: (meta && meta.last_played_utc) || "", played: (meta && meta.timespan_played) || "00:00:00" });
  }
  const games = [...found.values()];
  const need = games.filter(g => !g.title && g.id).map(g => g.id);
  if (need.length) await lookupNames(need);
  for (const g of games) { g.title = g.title || (names && names[g.id]) || g.fileTitle; delete g.fileTitle; }
  const played = games.filter(g => g.last_played).sort((a, b) => b.last_played.localeCompare(a.last_played));
  const never = games.filter(g => !g.last_played).sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()));
  gamesCache = { t: Date.now(), list: [...played, ...never] };
  return gamesCache.list;
}
async function userInfo() {
  const prof = await readJson(path.join(findRyuDir(), "system/Profiles.json"), {});
  const a = ((prof && prof.profiles) || []).find(x => x.user_id === prof.last_opened) || ((prof && prof.profiles) || [])[0];
  return a ? { name: a.name || "", image: a.image || "" } : { name: "", image: "" };
}
function battery() {
  try {
    const bats = fs.readdirSync("/sys/class/power_supply").filter(n => /^(BAT|battery)/i.test(n)).sort();
    for (const b of bats) {
      const d = path.join("/sys/class/power_supply", b);
      return { level: parseInt(fs.readFileSync(path.join(d, "capacity"), "utf8")),
        charging: ["Charging", "Full"].includes(fs.readFileSync(path.join(d, "status"), "utf8").trim()) };
    }
  } catch (e) {}
  return null;
}
function online() {
  try {
    for (const n of fs.readdirSync("/sys/class/net")) {
      if (n === "lo") continue;
      try { if (fs.readFileSync(`/sys/class/net/${n}/operstate`, "utf8").trim() === "up") return true; } catch (e) {}
    }
  } catch (e) {}
  return false;
}
async function artPath(tidRaw, kind) {
  const tid = tidRaw.toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 16);
  if (tid.length !== 16) return null;
  const p = path.join(CACHE, kind === "icon" ? `${tid}.jpg` : `${tid}_banner.jpg`);
  try { if ((await fsp.stat(p)).size > 0) return p; } catch (e) {}
  await fsp.mkdir(CACHE, { recursive: true });
  try {
    const size = kind === "icon" ? "512/512" : "1280/720";
    const r = await fetch(`https://api.nlib.cc/nx/${tid}/${kind}/${size}`, { headers: { "User-Agent": "homemenu/1.0" }, signal: AbortSignal.timeout(10000) });
    const buf = Buffer.from(await r.arrayBuffer());
    if (r.ok && buf[0] === 0xff && buf[1] === 0xd8) { await fsp.writeFile(p, buf); return p; }
  } catch (e) {}
  return null;
}

/* ---------------- Botón Guía del mando (cierra el juego) ---------------- */
// Lee los mandos de /dev/input; hace falta permiso (grupo "input" en muchas distros).
const BTN_MODE = 316, EV_KEY = 1;
const watched = new Map(); let padAccess = null;
function scanPads() {
  let txt = ""; try { txt = fs.readFileSync("/proc/bus/input/devices", "utf8"); } catch (e) { return; }
  let anyPad = false, anyOk = false;
  for (const block of txt.split("\n\n")) {
    const h = block.match(/H: Handlers=([^\n]*)/); if (!h || !/\bjs\d+/.test(h[1])) continue;
    const ev = h[1].match(/\b(event\d+)\b/); if (!ev) continue;
    anyPad = true;
    const dev = "/dev/input/" + ev[1];
    try { fs.accessSync(dev, fs.constants.R_OK); anyOk = true; } catch (e) { continue; }
    if (watched.has(dev)) continue;
    // Lectura sin bloqueo (O_NONBLOCK) para no trabar el cierre de la app
    let fd;
    try { fd = fs.openSync(dev, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK); } catch (e) { continue; }
    watched.set(dev, fd);
  }
  padAccess = anyPad ? anyOk : null;
}
const evBuf = Buffer.alloc(24 * 64);
function pollPads() {
  for (const [dev, fd] of watched) {
    for (;;) {
      let n = 0;
      try { n = fs.readSync(fd, evBuf, 0, evBuf.length, null); }
      catch (e) { if (e.code !== "EAGAIN") { try { fs.closeSync(fd); } catch (e2) {} watched.delete(dev); } break; }
      if (n <= 0) break;
      for (let o = 0; o + 24 <= n; o += 24) {
        const type = evBuf.readUInt16LE(o + 16), code = evBuf.readUInt16LE(o + 18), value = evBuf.readInt32LE(o + 20);
        if (type === EV_KEY && code === BTN_MODE && value === 1 && isPlaying() && Date.now() - state.started > 5000) stopGame();
      }
      if (n < evBuf.length) break;
    }
  }
}
function closePads() { for (const fd of watched.values()) { try { fs.closeSync(fd); } catch (e) {} } watched.clear(); }

/* ---------------- Arranque automático ---------------- */
function appExec() { return process.env.APPIMAGE || process.execPath; }
function setAutostart(on) {
  if (!on) { try { fs.unlinkSync(AUTOSTART); } catch (e) {} return; }
  fs.mkdirSync(path.dirname(AUTOSTART), { recursive: true });
  const exec = appExec().includes(" ") ? `"${appExec()}"` : appExec();
  fs.writeFileSync(AUTOSTART, `[Desktop Entry]\nType=Application\nName=HomeMenu\nExec=${exec}\nX-GNOME-Autostart-enabled=true\nTerminal=false\n`);
}

/* ---------------- Protocolo interno app:// ---------------- */
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
async function fileResp(p, type) {
  try { return new Response(await fsp.readFile(p), { headers: { "Content-Type": type, "Cache-Control": "no-store" } }); }
  catch (e) { return json({ error: "no existe" }, 404); }
}
async function handle(req) {
  const u = new URL(req.url), p = decodeURIComponent(u.pathname);
  if (req.method === "GET") {
    if (p === "/" || p === "/index.html") return fileResp(path.join(__dirname, "app/index.html"), "text/html; charset=utf-8");
    if (p === "/api/games") return json(await scanGames());
    if (p === "/api/user") return json(await userInfo());
    if (p === "/api/status") return json({ playing: isPlaying(), title: isPlaying() ? state.title : null, error: state.error, battery: battery(), online: online() });
    if (p === "/api/config") return json(await readJson(CONF, {}) || {});
    if (p === "/api/env") {
      const ryuDir = findRyuDir();
      const rcfg = await readJson(path.join(ryuDir, "Config.json"), null);
      return json({ version: app.getVersion(), ryuBin: findRyujinx(), ryuDir, ryuConfig: !!rcfg,
        ryuGameDirs: (rcfg && rcfg.game_dirs) || [], padAccess, autostart: exists(AUTOSTART), platform: process.platform });
    }
    if (p.startsWith("/fondos/")) { const f = path.join(FONDOS, path.basename(p)); return fileResp(f, MIME[path.extname(f).toLowerCase()] || "application/octet-stream"); }
    if (p.startsWith("/icon/") || p.startsWith("/banner/")) {
      const kind = p.startsWith("/icon/") ? "icon" : "banner";
      const f = await artPath(p.split("/")[2] || "", kind);
      return f ? fileResp(f, "image/jpeg") : json({ error: "sin imagen" }, 404);
    }
    return json({ error: "no existe" }, 404);
  }
  if (p === "/api/fondo") {
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length || buf.length > 40e6) return json({ ok: false }, 400);
    const ext = { "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" }[req.headers.get("content-type")] || ".jpg";
    await fsp.mkdir(FONDOS, { recursive: true });
    const name = `fondo_${Date.now()}${ext}`;
    await fsp.writeFile(path.join(FONDOS, name), buf);
    return json({ ok: true, url: "/fondos/" + name });
  }
  let data = {}; try { data = await req.json(); } catch (e) {}
  if (p === "/api/config") {
    await fsp.mkdir(path.dirname(CONF), { recursive: true });
    await fsp.writeFile(CONF + ".tmp", JSON.stringify(data, null, 1));
    await fsp.rename(CONF + ".tmp", CONF);
    return json({ ok: true });
  }
  if (p === "/api/launch") {
    const g = (await scanGames()).find(x => x.key === data.key);
    if (!g) return json({ ok: false, error: "nogame" }, 404);
    // --hide-updates evita el aviso de actualización al abrir un juego (las versiones que no lo conocen lo ignoran, porque va antes de la ruta)
    return json(startProc([...(settings().fullscreen !== false ? ["--fullscreen"] : []), "--hide-updates", g.path], g.title));
  }
  if (p === "/api/ryujinx") return json(startProc([], "Ryujinx"));
  if (p === "/api/stop") { stopGame(); return json({ ok: true }); }
  if (p === "/api/autostart") { setAutostart(!!data.on); return json({ ok: true, on: exists(AUTOSTART) }); }
  if (p === "/api/pick") {
    const opts = data.kind === "bin"
      ? { title: "Ryujinx", properties: ["openFile"], defaultPath: HOME }
      : { title: data.kind === "ryudir" ? "Ryujinx data folder" : "Games folder", properties: ["openDirectory"], defaultPath: HOME };
    const r = await dialog.showOpenDialog(win, opts);
    return json({ ok: !r.canceled && r.filePaths.length > 0, path: r.filePaths[0] || "" });
  }
  if (p === "/api/quit") { if (global.__endRec) global.__endRec(); setTimeout(() => { closePads(); app.exit(0); }, 200); return json({ ok: true }); }
  return json({ error: "no existe" }, 404);
}

/* ---------------- Ventana ---------------- */
if (process.env.MENU_SHOT || process.env.MENU_REC) app.setPath("userData", path.join(os.tmpdir(), "homemenu-test-" + process.pid));
const gotLock = process.env.MENU_SHOT || process.env.MENU_REC ? true : app.requestSingleInstanceLock();
if (!gotLock) app.exit(0);
app.on("second-instance", () => { if (win) { win.show(); win.focus(); } });

app.whenReady().then(() => {
  if (!gotLock) return;
  protocol.handle("app", req => handle(req).catch(e => json({ error: String(e) }, 500)));
  const windowed = process.argv.includes("--ventana") || process.argv.includes("--windowed");
  const rec = process.env.MENU_REC;
  const shot = process.env.MENU_SHOT, [sw, sh] = (process.env.MENU_SIZE || "1280x720").split("x").map(Number);
  win = new BrowserWindow({
    width: shot || rec ? sw : 1280, height: shot || rec ? sh : 720, fullscreen: !windowed && !shot && !rec, show: !shot && !rec, useContentSize: true, autoHideMenuBar: true, backgroundColor: "#2d2d2d",
    title: "HomeMenu", icon: path.join(__dirname, "build/icon.png"),
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, offscreen: !!(shot || rec) },
  });
  win.removeMenu();
  win.loadURL("app://menu/index.html" + (process.env.MENU_QUERY ? "?" + process.env.MENU_QUERY : ""));
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F11") win.setFullScreen(!win.isFullScreen());
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
  scanPads(); setInterval(scanPads, 4000); setInterval(pollPads, 50);
  if (rec) {     // grabación del video de presentación: guarda cuadros a 30 fps
    fs.mkdirSync(rec, { recursive: true });
    let last = null, n = 0; const t0 = Date.now();
    win.webContents.setFrameRate(30);
    win.webContents.on("paint", (e, dirty, img) => { last = img; });
    const iv = setInterval(() => { if (last) fs.writeFileSync(path.join(rec, `f${String(n++).padStart(5, "0")}.jpg`), last.toJPEG(92)); }, 1000 / 30);
    global.__endRec = () => { clearInterval(iv); fs.writeFileSync(path.join(rec, "meta.json"), JSON.stringify({ frames: n, secs: (Date.now() - t0) / 1000 })); };
  }
  if (shot) {   // solo para pruebas: dibuja la ventana fuera de pantalla y guarda una captura
    let last = null;
    win.webContents.setFrameRate(15);
    win.webContents.on("paint", (e, dirty, img) => { last = img; });
    setTimeout(() => { if (last) fs.writeFileSync(shot, last.toPNG()); closePads(); app.exit(0); }, +(process.env.MENU_SHOT_DELAY || 7000));
  }
});
app.on("window-all-closed", () => { closePads(); app.exit(0); });
app.on("before-quit", closePads);
