const os = require("node:os");
const { setTimeout: sleep } = require("node:timers/promises");
const { listen } = require("./connect");
const { createBot } = require("./bot");

// Dán cookie Facebook của bạn vào giữa hai dấu nháy bên dưới.
const cookie = "DAN_COOKIE_CUA_BAN_VAO_DAY";

// ═══════════════════════════════════════════════════════════════
//  CYBERPUNK ANSI / TRUECOLOR ENGINE
// ═══════════════════════════════════════════════════════════════
const isTTY = Boolean(process.stdout.isTTY);
const ESC = "\x1b[";
const RESET = isTTY ? `${ESC}0m` : "";
const BOLD = isTTY ? `${ESC}1m` : "";
const DIM = isTTY ? `${ESC}2m` : "";
const ITALIC = isTTY ? `${ESC}3m` : "";
const HIDE_CURSOR = isTTY ? `${ESC}?25l` : "";
const SHOW_CURSOR = isTTY ? `${ESC}?25h` : "";

const rgb = (r, g, b) => (isTTY ? `${ESC}38;2;${r};${g};${b}m` : "");
const bgRgb = (r, g, b) => (isTTY ? `${ESC}48;2;${r};${g};${b}m` : "");

const C = {
  neonGreen: rgb(0, 255, 136),
  matrix: rgb(0, 200, 90),
  darkGreen: rgb(15, 95, 55),
  cyan: rgb(0, 240, 255),
  blue: rgb(70, 145, 255),
  violet: rgb(175, 95, 255),
  magenta: rgb(255, 65, 185),
  amber: rgb(255, 195, 45),
  red: rgb(255, 65, 85),
  white: rgb(235, 245, 255),
  gray: rgb(110, 125, 145),
  darkGray: rgb(55, 68, 82),
  pillGreen: `${bgRgb(8, 52, 34)}${rgb(0, 255, 136)}${BOLD}`,
  pillCyan: `${bgRgb(8, 42, 58)}${rgb(0, 240, 255)}${BOLD}`,
  pillPink: `${bgRgb(58, 12, 42)}${rgb(255, 85, 195)}${BOLD}`,
  pillAmber: `${bgRgb(58, 42, 8)}${rgb(255, 205, 60)}${BOLD}`,
  pillRed: `${bgRgb(62, 12, 22)}${rgb(255, 85, 100)}${BOLD}`,
};

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function gradientText(text, stops) {
  if (!isTTY || !text.length) return text;
  const max = Math.max(1, text.length - 1);
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " ") {
      out += ch;
      continue;
    }
    const pos = (i / max) * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(pos));
    const localT = pos - idx;
    const [r1, g1, b1] = stops[idx];
    const [r2, g2, b2] = stops[idx + 1];
    out += `${rgb(lerp(r1, r2, localT), lerp(g1, g2, localT), lerp(b1, b2, localT))}${ch}`;
  }
  return out + RESET;
}

const CYBER_GRADIENT = [
  [0, 255, 136],
  [0, 240, 255],
  [120, 120, 255],
  [255, 65, 185],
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
//  HELPERS & STATS
// ═══════════════════════════════════════════════════════════════
const stats = {
  startedAt: Date.now(),
  messages: 0,
  reactions: 0,
  reads: 0,
  events: 0,
  errors: 0,
};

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

function hr(width = 64, char = "─", color = C.darkGray) {
  return `${color}${char.repeat(width)}${RESET}`;
}

function truncateText(text, max = 56) {
  const s = String(text || "").replace(/\r?\n/g, " ↵ ");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function updateLiveTitle(status = "ONLINE") {
  setTitle(`annie_dev [${status}] • MSG:${stats.messages} • REACT:${stats.reactions} • ERR:${stats.errors}`);
}

// ═══════════════════════════════════════════════════════════════
//  HACKER INTRO ANIMATIONS
// ═══════════════════════════════════════════════════════════════
async function matrixRainIntro() {
  if (!isTTY) return;
  const cols = Math.min(process.stdout.columns || 72, 74);
  const rows = 9;
  const drops = Array.from({ length: cols }, () => Math.floor(Math.random() * rows));

  process.stdout.write(HIDE_CURSOR);
  console.clear();

  for (let frame = 0; frame < 10; frame++) {
    let out = `${ESC}1;1H`;
    for (let y = 0; y < rows; y++) {
      let row = "";
      for (let x = 0; x < cols; x++) {
        const dist = drops[x] - y;
        if (dist === 0) {
          row += `${C.white}${BOLD}${MATRIX_CHARS[(Math.random() * MATRIX_CHARS.length) | 0]}`;
        } else if (dist > 0 && dist <= 2) {
          row += `${C.neonGreen}${MATRIX_CHARS[(Math.random() * MATRIX_CHARS.length) | 0]}`;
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
      if (Math.random() > 0.2) drops[x] = (drops[x] + 1) % (rows + 5);
    }
    await sleep(38);
  }
  console.clear();
}

async function decodeLogoAnimation() {
  if (!isTTY) {
    for (const line of LOGO) console.log(line);
    return;
  }
  const glitchChars = "▓▒░█╬╪┼╫#%&@$*01";
  const steps = 8;

  for (let step = 0; step <= steps; step++) {
    const ratio = step / steps;
    let out = `${ESC}1;1H\n`;
    for (let r = 0; r < LOGO.length; r++) {
      const target = LOGO[r];
      let line = "";
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        if (ch === " ") {
          line += " ";
        } else if (Math.random() <= ratio * 1.15 || step === steps) {
          line += ch;
        } else {
          line += glitchChars[(Math.random() * glitchChars.length) | 0];
        }
      }
      out += `${BOLD}${gradientText(line, CYBER_GRADIENT)}\n`;
    }
    process.stdout.write(out);
    await sleep(45);
  }
}

async function typeLine(text, color = C.cyan, delay = 10) {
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

async function bootStep(label, tag, ms = 180) {
  const barWidth = 18;
  if (!isTTY) {
    console.log(`  [OK] ${label} :: ${tag}`);
    return;
  }
  const frames = 5;
  for (let i = 1; i <= frames; i++) {
    const filled = Math.round((i / frames) * barWidth);
    const bar = `${C.neonGreen}${"█".repeat(filled)}${C.darkGray}${"░".repeat(barWidth - filled)}${RESET}`;
    const pct = `${String(Math.round((i / frames) * 100)).padStart(3, " ")}%`;
    process.stdout.write(`\r  ${C.cyan}◈${RESET} ${C.white}${label.padEnd(28)}${RESET} [${bar}] ${C.amber}${pct}${RESET}`);
    await sleep(ms / frames);
  }
  process.stdout.write(`\r  ${C.neonGreen}✔${RESET} ${C.white}${label.padEnd(28)}${RESET} ${C.pillGreen} OK ${RESET} ${C.gray}${tag}${RESET}\n`);
}

function createSpinner(label) {
  if (!isTTY) {
    console.log(`  ... ${label}`);
    return { stop: (ok, msg) => console.log(`  ${ok ? "✔" : "✖"} ${msg}`) };
  }
  let idx = 0;
  const timer = setInterval(() => {
    const f = SPINNER_FRAMES[idx++ % SPINNER_FRAMES.length];
    process.stdout.write(`\r  ${C.cyan}${BOLD}${f}${RESET} ${C.white}${label}${RESET} ${C.darkGray}[0x${randHex(6)}]${RESET}   `);
  }, 70);
  timer.unref?.();
  return {
    stop(ok, msg) {
      clearInterval(timer);
      const badge = ok ? `${C.pillGreen} ONLINE ${RESET}` : `${C.pillRed} FAILED ${RESET}`;
      process.stdout.write(`\r  ${ok ? C.neonGreen + "●" : C.red + "✖"}${RESET} ${badge} ${C.white}${msg}${RESET}${" ".repeat(18)}\n`);
    },
  };
}

async function showHackerBanner(commandCount, aliasCount) {
  setTitle("annie_dev [BOOTING…]");
  await matrixRainIntro();
  await decodeLogoAnimation();

  console.log("");
  console.log(`  ${C.darkGray}╭${"─".repeat(62)}╮${RESET}`);
  console.log(`  ${C.darkGray}│${RESET}  ${BOLD}${gradientText("⚡ MESSENGER CORE ENGINE  //  annie_dev BOT v2.0", CYBER_GRADIENT)}${RESET}            ${C.darkGray}│${RESET}`);
  console.log(`  ${C.darkGray}│${RESET}  ${C.gray}HOST:${RESET} ${C.cyan}${os.hostname().slice(0, 14).padEnd(14)}${RESET}  ${C.gray}NODE:${RESET} ${C.neonGreen}${process.version.padEnd(8)}${RESET}  ${C.gray}UID:${RESET} ${C.magenta}${maskUID(cookie).padEnd(12)}${RESET} ${C.darkGray}│${RESET}`);
  console.log(`  ${C.darkGray}╰${"─".repeat(62)}╯${RESET}\n`);

  await bootStep("CRYPTO / SESSION KEY", `0x${randHex(8)}`, 170);
  await bootStep("LIGHTSPEED + E2EE BRIDGE", "TLS 1.3 READY", 180);
  await bootStep("COMMAND MATRIX LOADER", `${commandCount} cmds / ${aliasCount} aliases`, 190);
  await bootStep("MEDIA UPLOAD PIPELINE", "HTTP/MULTIPART", 160);
  console.log("");
}

// ═══════════════════════════════════════════════════════════════
//  REAL-TIME EVENT RENDERER
// ═══════════════════════════════════════════════════════════════
function showEvent(event) {
  const time = clock(event.timestamp ?? event.time);
  const thread = shortId(event.threadID);

  if (event.type === "message" || event.type === "message_reply") {
    stats.messages++;
    updateLiveTitle();
    const isReply = event.type === "message_reply";
    const badge = isReply ? `${C.pillPink} ↩ REPLY ${RESET}` : `${C.pillGreen} ✉ MSG ${RESET}`;
    const body = event.body ? truncateText(event.body, 54) : `${C.gray}${ITALIC}(không có nội dung văn bản)${RESET}`;
    const attach = event.attachments?.length
      ? `\n  ${C.darkGray}│${RESET}  ${C.gray}ATTACH${RESET}  ${C.amber}${event.attachments.length} tệp đính kèm${RESET}`
      : "";

    console.log(
      `\n  ${C.darkGray}╭─${RESET} ${badge} ${C.gray}${time}${RESET} ${C.darkGray}·${RESET} ${C.cyan}#${stats.messages}${RESET}\n` +
      `  ${C.darkGray}│${RESET}  ${C.gray}FROM${RESET}    ${C.neonGreen}${shortId(event.senderID)}${RESET}   ${C.gray}THREAD${RESET}  ${C.blue}${thread}${RESET}\n` +
      `  ${C.darkGray}│${RESET}  ${C.gray}BODY${RESET}    ${C.white}${body}${RESET}` +
      attach +
      `\n  ${C.darkGray}╰${"─".repeat(62)}${RESET}`
    );
    return;
  }

  if (event.type === "message_reaction" || event.type === "reaction") {
    stats.reactions++;
    updateLiveTitle();
    const icon = event.reaction || event.emoji || "•";
    console.log(`  ${C.pillAmber} ✦ REACT ${RESET} ${C.gray}${time}${RESET}  ${C.white}${icon}${RESET}  ${C.gray}from${RESET} ${C.cyan}${shortId(event.userID || event.senderID)}${RESET} ${C.darkGray}·${RESET} ${C.blue}${thread}${RESET}`);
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
  console.log(`  ${C.pillCyan} ◇ EVENT ${RESET} ${C.gray}${time}${RESET}  ${C.cyan}${event.type || event.kind || "unknown"}${extra}${RESET} ${C.darkGray}·${RESET} ${C.blue}${thread}${RESET}${C.gray}${desc}${RESET}`);
}

// ═══════════════════════════════════════════════════════════════
//  MAIN BOOTSTRAP
// ═══════════════════════════════════════════════════════════════
async function main() {
  if (!cookie || cookie === "DAN_COOKIE_CUA_BAN_VAO_DAY") {
    console.error(`\n  ${C.pillRed} ERROR ${RESET} ${C.red}Chưa điền cookie!${RESET} Mở ${C.cyan}run.js${RESET} và dán cookie Facebook của bạn.\n`);
    process.exitCode = 1;
    return;
  }

  const cleanupCursor = () => process.stdout.write(SHOW_CURSOR + RESET);
  process.once("exit", cleanupCursor);

  const bot = createBot({ cookie });
  await showHackerBanner(bot.commands.size, bot.aliases.size);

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
        console.log(`  ${C.pillAmber} WARN ${RESET} ${C.amber}Kết nối: ${error.message}${RESET}`);
      },
    });

    bot.attachListener(listener);
    spinner.stop(true, "KẾT NỐI THÀNH CÔNG — ĐANG LẮNG NGHE THỜI GIAN THỰC");
    updateLiveTitle("ONLINE");

    console.log(`  ${hr(64, "═", C.darkGreen)}`);
    await typeLine("  >> ACCESS GRANTED // Nhấn Ctrl+C để ngắt kết nối an toàn", C.neonGreen, 8);
    console.log(`  ${hr(64, "═", C.darkGreen)}\n`);
    process.stdout.write(SHOW_CURSOR);

    // Log nhịp tim gọn nhẹ mỗi 10 phút
    const heartbeat = setInterval(() => {
      const upSec = Math.floor((Date.now() - stats.startedAt) / 1000);
      const h = Math.floor(upSec / 3600);
      const m = Math.floor((upSec % 3600) / 60);
      const s = upSec % 60;
      const ram = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
      console.log(
        `  ${C.darkGray}◈ HEARTBEAT${RESET}  ${C.neonGreen}UP ${h}h ${m}m ${s}s${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.cyan}RAM ${ram}MB${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.magenta}MSG ${stats.messages}${RESET}` +
        `  ${C.darkGray}|${RESET} ${C.amber}REACT ${stats.reactions}${RESET}` +
        `  ${C.darkGray}|${RESET} ${stats.errors ? C.red : C.gray}ERR ${stats.errors}${RESET}`
      );
    }, 10 * 60 * 1000);
    heartbeat.unref?.();

    const stop = async () => {
      clearInterval(heartbeat);
      setTitle("annie_dev [SHUTTING DOWN]");
      console.log(`\n  ${hr(64, "─", C.darkGray)}`);
      const shutSpin = createSpinner("Đang đóng kết nối & xóa dấu vết phiên…");
      bot.stop();
      listener.close();
      await listener.closed;
      shutSpin.stop(true, "ĐÃ NGẮT KẾT NỐI GỌN GÀNG. HẸN GẶP LẠI!");
      console.log(`  ${hr(64, "─", C.darkGray)}\n`);
      process.exit(0);
    };
    process.once("SIGINT", stop);
  } catch (error) {
    spinner.stop(false, `KHÔNG THỂ KẾT NỐI: ${error.message}`);
    setTitle("annie_dev [OFFLINE]");
    process.stdout.write(SHOW_CURSOR);
    process.exitCode = 1;
  }
}

main();
