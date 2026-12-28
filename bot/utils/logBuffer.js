const ANSI_RE = /\x1b\[[0-9;]*m/g;
const MAX_LINES = 300;
const lines = [];
let installed = false;

function stripAnsi(text) {
    return String(text || "").replace(ANSI_RE, "");
}

function pushLine(prefix, args) {
    const raw = args
        .map((a) => (typeof a === "string" ? a : a?.stack || a?.message || String(a)))
        .join(" ");
    const clean = stripAnsi(raw).replace(/\r/g, "");
    for (const part of clean.split("\n")) {
        const line = part.trimEnd();
        if (!line) continue;
        lines.push(prefix ? `${prefix}${line}` : line);
        if (lines.length > MAX_LINES) lines.shift();
    }
}

function installLogCapture() {
    if (installed) return;
    installed = true;

    const origLog = console.log.bind(console);
    const origError = console.error.bind(console);
    const origWarn = console.warn.bind(console);

    console.log = (...args) => {
        pushLine("", args);
        origLog(...args);
    };
    console.warn = (...args) => {
        pushLine("[WARN] ", args);
        origWarn(...args);
    };
    console.error = (...args) => {
        pushLine("[ERR] ", args);
        origError(...args);
    };
}

function getRecentLogs(count = 20) {
    const n = Math.max(1, Math.min(80, Number(count) || 20));
    return lines.slice(-n);
}

function getTotalLogCount() {
    return lines.length;
}

module.exports = {
    installLogCapture,
    getRecentLogs,
    getTotalLogCount,
    stripAnsi
};
