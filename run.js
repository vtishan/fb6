const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { setTimeout: sleep } = require("node:timers/promises");

// Supervisor tự khởi động lại trong cùng cửa sổ terminal khi !rs (exit code 42)
const RESTART_EXIT_CODE = 42;
if (process.env.ANNIE_WORKER !== "1") {
  let recentRestarts = [];
  const startWorker = () => {
    const child = spawn(process.argv[0], process.argv.slice(1), {
      stdio: "inherit",
      env: { ...process.env, ANNIE_WORKER: "1" },
    });
    child.on("exit", (code) => {
      if (code === RESTART_EXIT_CODE) {
        const now = Date.now();
        recentRestarts = recentRestarts.filter((t) => now - t < 30000);
        recentRestarts.push(now);
        if (recentRestarts.length > 3) {
          console.error("\n[SUPERVISOR] Phát hiện restart liên tục (>3 lần/30s) — đã tự dừng để tránh vòng lặp!");
          process.exit(1);
        }
        setTimeout(startWorker, 600);
      } else {
        process.exit(code ?? 0);
      }
    });
  };
  startWorker();
  process.on("SIGINT", () => {});
  return;
}

const { installLogCapture } = require("./bot/utils/logBuffer");
installLogCapture();
const { listen } = require("./connect");
const { createBot } = require("./bot");
const { getConfig } = require("./bot/utils/settings");

// Dán cookie Facebook (dạng chuỗi hoặc JSON export) vào cookie.txt / bot/cookie.txt (đã .gitignore).
const RAW_COOKIE = "DAN_COOKIE_CUA_BAN_VAO_DAY";
function parseCookieInput(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      const data = JSON.parse(text);
      const list = Array.isArray(data) ? data : (Array.isArray(data?.cookies) ? data.cookies : []);
      const pairs = list.filter((c) => c?.name && c?.value != null).map((c) => `${c.name}=${c.value}`);
      if (pairs.length) return pairs.join("; ");
    } catch {}
  }
  return text.replace(/^\s*cookie\s*:\s*/i, "");
}
function loadCookieFromFiles() {
  const candidates = [path.join(__dirname, "bot", "cookie.txt"), path.join(__dirname, "cookie.txt")]
    .filter((f) => fs.existsSync(f))
    .map((f) => ({ file: f, mtime: fs.statSync(f).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  for (const { file } of candidates) {
    const parsed = parseCookieInput(fs.readFileSync(file, "utf8"));
    if (parsed) return parsed;
  }
  return "";
}
const cookie = (RAW_COOKIE && RAW_COOKIE !== "DAN_COOKIE_CUA_BAN_VAO_DAY")
  ? parseCookieInput(RAW_COOKIE)
  : parseCookieInput(process.env.FB_COOKIE || loadCookieFromFiles());

// ═══════════════════════════════════════════════════════════════
//  ULTRA TRUECOLOR / NEON AURORA ENGINE
// ═══════════════════════════════════════════════════════════════
const isTTY = Boolean(process.stdout.isTTY);
const ESC = "\x1b[";
const RESET = isTTY ? `${ESC}0m` : "";
const BOLD = isTTY ? `${ESC}1m` : "";
const DIM = isTTY ? `${ESC}2m` : "";
const ITALIC = isTTY ? `${ESC}3m` : "";
const CLEAR_LINE = isTTY ? `${ESC}2K\r` : "\r";
const HIDE_CURSOR = isTTY ? `${ESC}?25l` : "";
const SHOW_CURSOR = isTTY ? `${ESC}?25h` : "";

const rgb = (r, g, b) => (isTTY ? `${ESC}38;2;${r};${g};${b}m` : "");
const bgRgb = (r, g, b) => (isTTY ? `${ESC}48;2;${r};${g};${b}m` : "");

const C = {
  neonGreen: rgb(0, 255, 148),
  emerald: rgb(16, 210, 120),
  darkGreen: rgb(14, 88, 56),
  cyan: rgb(0, 238, 255),
  sky: rgb(56, 189, 248),
  blue: rgb(96, 165, 250),
  indigo: rgb(129, 140, 248),
  violet: rgb(192, 132, 252),
  pink: rgb(255, 82, 192),
  rose: rgb(251, 113, 133),
  amber: rgb(255, 204, 51),
  orange: rgb(255, 138, 61),
  red: rgb(255, 72, 92),
  white: rgb(240, 248, 255),
  silver: rgb(180, 196, 214),
  gray: rgb(118, 134, 154),
  darkGray: rgb(62, 76, 94),

  pillGreen: `${bgRgb(8, 54, 36)}${rgb(0, 255, 148)}${BOLD}`,
  pillCyan: `${bgRgb(8, 44, 62)}${rgb(0, 238, 255)}${BOLD}`,
  pillViolet: `${bgRgb(44, 18, 72)}${rgb(212, 150, 255)}${BOLD}`,
  pillPink: `${bgRgb(64, 12, 46)}${rgb(255, 96, 200)}${BOLD}`,
  pillAmber: `${bgRgb(62, 44, 8)}${rgb(255, 210, 68)}${BOLD}`,
  pillOrange: `${bgRgb(64, 28, 10)}${rgb(255, 150, 72)}${BOLD}`,
  pillRed: `${bgRgb(68, 14, 24)}${rgb(255, 96, 112)}${BOLD}`,
};

const ANSI_STRIP_RE = /\x1b\[[0-9;]*m/g;
function stripAnsi(s) {
  return String(s).replace(ANSI_STRIP_RE, "");
}
function visibleLen(s) {
  return [...stripAnsi(s)].length;
}
function padRight(s, width) {
  const diff = width - visibleLen(s);
  return diff > 0 ? s + " ".repeat(diff) : s;
}

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function gradientText(text, stops, shift = 0) {
  if (!isTTY || !text.length) return text;
  const max = Math.max(1, text.length - 1);
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " ") {
      out += ch;
      continue;
    }
    const raw = (i / max + shift) % 1;
    const pos = (raw < 0 ? raw + 1 : raw) * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(pos));
    const localT = pos - idx;
    const [r1, g1, b1] = stops[idx];
    const [r2, g2, b2] = stops[idx + 1];
    out += `${rgb(lerp(r1, r2, localT), lerp(g1, g2, localT), lerp(b1, b2, localT))}${ch}`;
  }
  return out + RESET;
}

const AURORA_GRADIENT = [
  [0, 255, 148],
  [0, 238, 255],
  [96, 140, 255],
  [192, 100, 255],
  [255, 82, 192],
  [255, 190, 56],
];

const BORDER_GRADIENT = [
  [0, 238, 255],
  [140, 110, 255],
  [255, 82, 192],
];

const MATRIX_CHARS = "01アイウエオカキクケコサシスセソタチツテト#$%&*@+<>?";
const HEX_CHARS = "0123456789ABCDEF";
const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

const LOGO = [
  "   █████╗ ███╗   ██╗███╗   ██╗██╗███████╗        ██████╗ ███████╗██╗   ██╗",
  "  ██╔══██╗████╗  ██║████╗  ██║██║██╔════╝        ██╔══██╗██╔════╝██║   ██║",
  "  ███████║██╔██╗ ██║██╔██╗ ██║██║█████╗          ██║  ██║█████╗  ██║   ██║",
  "  ██╔══██║██║╚██╗██║██║╚██╗██║██║██╔══╝          ██║  ██║██╔══╝  ╚██╗ ██╔╝",
  "  ██║  ██║██║ ╚████║██║ ╚████║██║███████╗███████╗██████╔╝███████╗ ╚████╔╝ ",
  "  ╚═╝  ╚═╝╚═╝  ╚═══╝╚═╝  ╚═══╝╚═╝╚══════╝╚══════╝╚═════╝ ╚══════╝  ╚═══╝  ",
];

// ═══════════════════════════════════════════════════════════════
//  HELPERS & LIVE TELEMETRY
// ═══════════════════════════════════════════════════════════════
const stats = {
  startedAt: Date.now(),
  messages: 0,
  replies: 0,
  reactions: 0,
  reads: 0,
  events: 0,
  errors: 0,
};

const BOX_W = 70; // Chiều rộng bên trong khung

function setTitle(text) {
  if (isTTY) process.stdout.write(`\x1b]0;${text}\x07`);
}

function clock(timestamp) {
  const value = Number(timestamp);
  const d = Number.isFinite(value) && value > 0 ? new Date(value) : new Date();
  return d.toLocaleTimeString("vi-VN", { hour12: false });
}

function shortId(value) {
  if (value == null) return "—";
  const text = String(value);
  return text.length > 18 ? `${text.slice(0, 8)}…${text.slice(-5)}` : text;
}

function maskUID(cookieStr) {
  const m = String(cookieStr || "").match(/(?:^|;\s*)c_user=(\d+)/);
  if (!m) return "UNKNOWN";
  const id = m[1];
  return id.length > 8 ? `${id.slice(0, 4)}••••${id.slice(-4)}` : id;
}

function randHex(len = 8) {
  let s = "";
  for (let i = 0; i < len; i++) s += HEX_CHARS[(Math.random() * 16) | 0];
  return s;
}

function truncateText(text, max = 56) {
  const s = String(text || "").replace(/\r?\n/g, " ↵ ");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function boxTop(left = "╭", right = "╮", fill = "─", width = BOX_W) {
  return `  ${gradientText(left + fill.repeat(width) + right, BORDER_GRADIENT)}`;
}

function boxBot(left = "╰", right = "╯", fill = "─", width = BOX_W) {
  return `  ${gradientText(left + fill.repeat(width) + right, BORDER_GRADIENT)}`;
}

function boxSep(width = BOX_W) {
  return `  ${gradientText("├" + "─".repeat(width) + "┤", BORDER_GRADIENT)}`;
}

function boxRow(content, width = BOX_W) {
  const inner = padRight(`  ${content}`, width);
  return `  ${C.cyan}│${RESET}${inner}${C.pink}│${RESET}`;
}

function gradRule(width = BOX_W + 2, char = "━") {
  return `  ${gradientText(char.repeat(width), AURORA_GRADIENT)}`;
}

function countMediaVideos() {
  const dir = path.join(__dirname, "bot", "data", "media");
  try {
    let total = 0;
    let cats = 0;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      const list = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      if (Array.isArray(list)) {
        total += list.length;
        cats++;
      }
    }
    return { total, cats };
  } catch {
    return { total: 0, cats: 0 };
  }
}

function updateLiveTitle(status = "ONLINE") {
  setTitle(`annie_dev [${status}] • MSG:${stats.messages} • REACT:${stats.reactions} • ERR:${stats.errors}`);
}

// ═══════════════════════════════════════════════════════════════
//  ANIMATIONS: MATRIX RAIN + SHIMMER LOGO + CLEAN BOOT SEQUENCE
// ═══════════════════════════════════════════════════════════════
async function matrixRainIntro() {
  if (!isTTY) return;
  const cols = Math.min(process.stdout.columns || 76, 76);
  const rows = 9;
  const drops = Array.from({ length: cols }, () => Math.floor(Math.random() * rows));
  const colColors = Array.from({ length: cols }, (_, i) => {
    const t = i / Math.max(1, cols - 1);
    return t < 0.35 ? C.neonGreen : t < 0.7 ? C.cyan : C.violet;
  });

  process.stdout.write(HIDE_CURSOR);
  console.clear();

  for (let frame = 0; frame < 11; frame++) {
    let out = `${ESC}1;1H`;
    for (let y = 0; y < rows; y++) {
      let row = "";
      for (let x = 0; x < cols; x++) {
        const dist = drops[x] - y;
        if (dist === 0) {
          row += `${C.white}${BOLD}${MATRIX_CHARS[(Math.random() * MATRIX_CHARS.length) | 0]}`;
        } else if (dist > 0 && dist <= 2) {
          row += `${colColors[x]}${MATRIX_CHARS[(Math.random() * MATRIX_CHARS.length) | 0]}`;
        } else if (dist > 2 && dist <= 5) {
          row += `${C.darkGreen}${MATRIX_CHARS[(Math.random() * MATRIX_CHARS.length) | 0]}`;
        } else {
          row += " ";
        }
      }
      out += row + RESET + "\n";
    }
    process.stdout.write(out);
    for (let x = 0; x < cols; x++) {
      if (Math.random() > 0.18) drops[x] = (drops[x] + 1) % (rows + 5);
    }
    await sleep(34);
  }
  console.clear();
}

async function decodeAndShimmerLogo() {
  if (!isTTY) {
    for (const line of LOGO) console.log(line);
    return;
  }
  const glitchChars = "▓▒░█╬╪┼╫#%&@$*01";
  const decodeSteps = 7;

  for (let step = 0; step <= decodeSteps; step++) {
    const ratio = step / decodeSteps;
    let out = `${ESC}1;1H\n`;
    for (const target of LOGO) {
      let line = "";
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        if (ch === " ") line += " ";
        else if (Math.random() <= ratio * 1.18 || step === decodeSteps) line += ch;
        else line += glitchChars[(Math.random() * glitchChars.length) | 0];
      }
      out += `${BOLD}${gradientText(line, AURORA_GRADIENT, step * 0.06)}\n`;
    }
    process.stdout.write(out);
    await sleep(38);
  }

  // Hiệu ứng sóng màu Aurora lướt qua logo
  for (let w = 0; w < 6; w++) {
    let out = `${ESC}1;1H\n`;
    for (let r = 0; r < LOGO.length; r++) {
      out += `${BOLD}${gradientText(LOGO[r], AURORA_GRADIENT, w * 0.14 + r * 0.04)}\n`;
    }
    process.stdout.write(out);
    await sleep(42);
  }
}

async function typeLine(text, color = C.neonGreen, delay = 8) {
  if (!isTTY) {
    console.log(text);
    return;
  }
  process.stdout.write(color);
  for (const ch of text) {
    process.stdout.write(ch);
    await sleep(delay);
  }
  process.stdout.write(RESET + "\n");
}

async function bootStep(label, tag, accent = C.neonGreen, ms = 170) {
  const barWidth = 20;
  if (!isTTY) {
    console.log(`  [OK] ${label} :: ${tag}`);
    return;
  }
  const frames = 6;
  for (let i = 1; i <= frames; i++) {
    const filled = Math.round((i / frames) * barWidth);
    const bar = `${accent}${"█".repeat(filled)}${C.darkGray}${"░".repeat(barWidth - filled)}${RESET}`;
    const pct = `${String(Math.round((i / frames) * 100)).padStart(3, " ")}%`;
    process.stdout.write(`${CLEAR_LINE}  ${accent}◈${RESET} ${C.white}${label.padEnd(26)}${RESET} [${bar}] ${C.amber}${pct}${RESET}`);
    await sleep(ms / frames);
  }
  process.stdout.write(`${CLEAR_LINE}  ${C.neonGreen}✔${RESET} ${C.white}${label.padEnd(26)}${RESET} ${C.pillGreen} OK ${RESET}  ${accent}${tag}${RESET}\n`);
}

function createSpinner(label) {
  if (!isTTY) {
    console.log(`  ... ${label}`);
    return { stop: (ok, msg) => console.log(`  ${ok ? "✔" : "✖"} ${msg}`) };
  }
  let idx = 0;
  const spinColors = [C.neonGreen, C.cyan, C.blue, C.violet, C.pink, C.amber];
  const timer = setInterval(() => {
    const f = SPINNER_FRAMES[idx % SPINNER_FRAMES.length];
    const col = spinColors[idx % spinColors.length];
    idx++;
    process.stdout.write(`${CLEAR_LINE}  ${col}${BOLD}${f}${RESET} ${C.white}${label}${RESET} ${C.darkGray}[0x${randHex(6)}]${RESET}`);
  }, 65);
  timer.unref?.();
  return {
    stop(ok, msg) {
      clearInterval(timer);
      const badge = ok ? `${C.pillGreen} ONLINE ${RESET}` : `${C.pillRed} FAILED ${RESET}`;
      const dot = ok ? `${C.neonGreen}●${RESET}` : `${C.red}✖${RESET}`;
      process.stdout.write(`${CLEAR_LINE}  ${dot} ${badge} ${C.white}${BOLD}${msg}${RESET}\n`);
    },
  };
}

async function showCyberDashboard(bot) {
  const cfg = getConfig();
  const cmdCount = bot.commands.size;
  const aliasCount = bot.aliases.size;
  const media = countMediaVideos();
  const cachedCount = Object.keys(bot.mediaCache || {}).length;
  const totalRamGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
  const freeRamGB = (os.freemem() / 1024 / 1024 / 1024).toFixed(1);
  const cores = os.cpus().length;
  const watcherInfo = cfg.groupWatcherEnabled !== false
    ? `${C.neonGreen}ON${RESET} ${C.gray}(${(cfg.groupWatcherIntervalMs ?? 12000) / 1000}s)${RESET}`
    : `${C.rose}OFF${RESET} ${C.gray}(Pure WS)${RESET}`;

  setTitle("annie_dev [BOOTING…]");
  await matrixRainIntro();
  await decodeAndShimmerLogo();

  console.log("");
  console.log(boxTop("╔", "╗", "═"));
  console.log(boxRow(`${BOLD}${gradientText("⚡ MESSENGER CORE ENGINE  //  annie_dev BOT v2.0  •  AURORA", AURORA_GRADIENT)}${RESET}`));
  console.log(boxSep());
  console.log(boxRow(`${C.gray}HOST${RESET} ${C.cyan}${os.hostname().slice(0, 14).padEnd(14)}${RESET}  ${C.gray}OS${RESET} ${C.sky}${os.platform()} ${os.arch()}${RESET}  ${C.gray}CPU${RESET} ${C.violet}${cores} cores${RESET}  ${C.gray}NODE${RESET} ${C.neonGreen}${process.version}${RESET}`));
  console.log(boxRow(`${C.gray}UID ${RESET} ${C.pink}${BOLD}${maskUID(cookie).padEnd(14)}${RESET}  ${C.gray}RAM${RESET} ${C.amber}${freeRamGB}/${totalRamGB} GB${RESET}  ${C.gray}PREFIX${RESET} ${C.pillAmber} ${cfg.PREFIX || "!"} ${RESET}  ${C.gray}WATCH${RESET} ${watcherInfo}`));
  console.log(boxRow(`${C.gray}CMDS${RESET} ${C.neonGreen}${cmdCount}${RESET} ${C.gray}lệnh${RESET} / ${C.cyan}${aliasCount}${RESET} ${C.gray}aliases${RESET}  ${C.gray}MEDIA${RESET} ${C.violet}${media.total}${RESET} ${C.gray}videos (${media.cats} mục)${RESET}  ${C.gray}CACHE${RESET} ${C.pink}${cachedCount}${RESET}`));
  console.log(boxBot("╚", "╝", "═"));
  console.log("");

  await bootStep("CRYPTO / SESSION KEY", `0x${randHex(8)}`, C.cyan, 150);
  await bootStep("LIGHTSPEED + E2EE BRIDGE", "TLS 1.3 READY", C.sky, 160);
  await bootStep("COMMAND MATRIX LOADER", `${cmdCount} cmds • ${aliasCount} aliases`, C.violet, 160);
  await bootStep("MEDIA CACHE PIPELINE", `${cachedCount}/${media.total} cached`, C.pink, 150);
  await bootStep("GROUP WATCHER MODULE", cfg.groupWatcherEnabled !== false ? `HTTP/GQL ${(cfg.groupWatcherIntervalMs ?? 12000) / 1000}s` : "DISABLED", C.amber, 140);
  console.log("");
}

// ═══════════════════════════════════════════════════════════════
//  REAL-TIME COLORFUL EVENT CARDS
// ═══════════════════════════════════════════════════════════════
function showEvent(event) {
  const time = clock(event.timestamp ?? event.time);
  const thread = shortId(event.threadID);

  if (event.type === "message" || event.type === "message_reply") {
    stats.messages++;
    const isReply = event.type === "message_reply";
    if (isReply) stats.replies++;
    updateLiveTitle();

    const badge = isReply ? `${C.pillPink} ↩ REPLY ${RESET}` : `${C.pillGreen} ✉ MSG ${RESET}`;
    const scope = event.isGroup
      ? `${C.pillViolet} GROUP ${RESET}`
      : (event.isE2EE ? `${C.pillCyan} E2EE 1-1 ${RESET}` : `${C.pillCyan} 1-1 ${RESET}`);
    const body = event.body ? truncateText(event.body, 52) : `${C.gray}${ITALIC}(không có nội dung văn bản)${RESET}`;
    const senderName = shortId(event.senderID);

    console.log("");
    console.log(`  ${C.cyan}╭─${RESET} ${badge} ${scope} ${C.gray}${time}${RESET} ${C.darkGray}·${RESET} ${C.amber}#${stats.messages}${RESET}`);
    console.log(`  ${C.indigo}│${RESET}  ${C.gray}FROM${RESET}   ${C.neonGreen}${senderName}${RESET}   ${C.gray}THREAD${RESET}  ${C.sky}${thread}${RESET}`);
    console.log(`  ${C.violet}│${RESET}  ${C.gray}BODY${RESET}   ${C.white}${body}${RESET}`);
    if (event.attachments?.length) {
      console.log(`  ${C.violet}│${RESET}  ${C.gray}FILE${RESET}   ${C.orange}${event.attachments.length} tệp đính kèm${RESET}`);
    }
    console.log(`  ${gradientText("╰" + "─".repeat(62), BORDER_GRADIENT)}`);
    return;
  }

  if (event.type === "message_reaction" || event.type === "reaction") {
    stats.reactions++;
    updateLiveTitle();
    const icon = event.reaction || event.emoji || "•";
    console.log(`  ${C.pillAmber} ✦ REACT ${RESET} ${C.gray}${time}${RESET}  ${C.white}${icon}${RESET}  ${C.gray}from${RESET} ${C.pink}${shortId(event.userID || event.senderID)}${RESET} ${C.darkGray}·${RESET} ${C.sky}${thread}${RESET}`);
    return;
  }

  if (event.type === "read_receipt" || event.type === "mark_read") {
    stats.reads++;
    console.log(`  ${C.darkGray}  ✓✓ SEEN   ${time}  ·  thread ${thread}${RESET}`);
    return;
  }

  if (event.type === "api") return;

  stats.events++;
  const extra = event.logMessageType ? ` [${event.logMessageType}]` : "";
  const desc = event.logMessageBody || event.body ? ` · ${truncateText(event.logMessageBody || event.body, 40)}` : "";
  console.log(`  ${C.pillCyan} ◇ EVENT ${RESET} ${C.gray}${time}${RESET}  ${C.cyan}${event.type || event.kind || "unknown"}${C.violet}${extra}${RESET} ${C.darkGray}·${RESET} ${C.sky}${thread}${RESET}${C.silver}${desc}${RESET}`);
}

// ═══════════════════════════════════════════════════════════════
//  MAIN BOOTSTRAP
// ═══════════════════════════════════════════════════════════════
async function main() {
  if (!cookie || cookie === "DAN_COOKIE_CUA_BAN_VAO_DAY") {
    console.error(`\n  ${C.pillRed} ERROR ${RESET} ${C.red}Chưa điền cookie!${RESET} Dán cookie vào ${C.cyan}cookie.txt${RESET} hoặc ${C.cyan}bot/cookie.txt${RESET}.\n`);
    process.exitCode = 1;
    return;
  }

  const cleanupCursor = () => process.stdout.write(SHOW_CURSOR + RESET);
  process.once("exit", cleanupCursor);

  const bot = createBot({ cookie });
  await showCyberDashboard(bot);

  const spinner = createSpinner("Đang thiết lập đường hầm Messenger…");
  try {
    const listener = await listen(cookie, (event) => {
      showEvent(event);
      bot.handleEvent(event).catch((err) => {
        stats.errors++;
        updateLiveTitle();
        console.log(`  ${C.pillRed} BOT ERR ${RESET} ${C.red}${err.message}${RESET}`);
      });
    }, {
      onError(error) {
        stats.errors++;
        updateLiveTitle("WARN");
        console.log(`  ${C.pillOrange} WARN ${RESET} ${C.amber}Kết nối: ${error.message}${RESET}`);
      },
    });

    bot.attachListener(listener, { onMessage: showEvent });
    spinner.stop(true, "KẾT NỐI THÀNH CÔNG — ĐANG LẮNG NGHE THỜI GIAN THỰC");
    updateLiveTitle("ONLINE");

    console.log("");
    console.log(gradRule());
    await typeLine("  >> ACCESS GRANTED // Hệ thống annie_dev đã sẵn sàng · Ctrl+C để dừng", C.neonGreen, 7);
    console.log(gradRule());
    console.log("");
    process.stdout.write(SHOW_CURSOR);

    const heartbeat = setInterval(() => {
      const upSec = Math.floor((Date.now() - stats.startedAt) / 1000);
      const h = Math.floor(upSec / 3600);
      const m = Math.floor((upSec % 3600) / 60);
      const s = upSec % 60;
      const ram = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
      const cached = Object.keys(bot.mediaCache || {}).length;
      console.log(
        `  ${C.pillViolet} ◈ HEARTBEAT ${RESET}` +
        `  ${C.neonGreen}UP ${h}h ${m}m ${s}s${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.cyan}RAM ${ram}MB${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.pink}MSG ${stats.messages}${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.amber}REACT ${stats.reactions}${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.violet}CACHE ${cached}${RESET}` +
        `  ${C.darkGray}|${RESET} ${stats.errors ? C.red : C.gray}ERR ${stats.errors}${RESET}`
      );
    }, 10 * 60 * 1000);
    heartbeat.unref?.();

    const stop = async (exitCode = 0) => {
      clearInterval(heartbeat);
      setTitle(exitCode === RESTART_EXIT_CODE ? "annie_dev [RESTARTING]" : "annie_dev [SHUTTING DOWN]");
      console.log(`\n${gradRule(BOX_W + 2, "─")}`);
      const shutSpin = createSpinner(
        exitCode === RESTART_EXIT_CODE
          ? "Đang đóng kết nối để khởi động lại…"
          : "Đang đóng kết nối & dọn dẹp phiên…"
      );
      bot.stop();
      listener.close();
      await listener.closed;
      shutSpin.stop(true, exitCode === RESTART_EXIT_CODE ? "ĐANG KHỞI ĐỘNG LẠI…" : "ĐÃ NGẮT KẾT NỐI GỌN GÀNG. HẸN GẶP LẠI!");
      console.log(`${gradRule(BOX_W + 2, "─")}\n`);
      process.exit(exitCode);
    };
    bot.onRestart = () => stop(RESTART_EXIT_CODE);
    process.once("SIGINT", () => stop(0));
  } catch (error) {
    spinner.stop(false, `KHÔNG THỂ KẾT NỐI: ${error.message}`);
    setTitle("annie_dev [OFFLINE]");
    process.stdout.write(SHOW_CURSOR);
    process.exitCode = 1;
  }
}

main();
