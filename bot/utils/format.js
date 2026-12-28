const TIME_ZONE = "Asia/Ho_Chi_Minh";

function getVietnamDateParts(date = new Date()) {
    const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
    });
    const parts = {};
    for (const part of formatter.formatToParts(date)) {
        if (part.type !== "literal") parts[part.type] = part.value;
    }
    return parts;
}

function formatDateTime(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return "Không xác định";
    const p = getVietnamDateParts(d);
    return `${p.hour}:${p.minute}:${p.second} ${p.day}/${p.month}/${p.year}`;
}

function formatClock(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return new Date().toLocaleTimeString("vi-VN", { hour12: false });
    const p = getVietnamDateParts(d);
    return `${p.hour}:${p.minute}:${p.second}`;
}

function formatDateKey(date = new Date()) {
    const p = getVietnamDateParts(date);
    return `${p.year}-${p.month}-${p.day}`;
}

function formatUptime(uptimeSeconds = process.uptime()) {
    const total = Math.max(0, Math.floor(Number(uptimeSeconds) || 0));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const parts = [];
    if (d > 0) parts.push(`${d} ngày`);
    if (h > 0) parts.push(`${h} giờ`);
    if (m > 0) parts.push(`${m} phút`);
    parts.push(`${s} giây`);
    return parts.join(" ");
}

function formatShortUptime(uptimeSeconds = process.uptime()) {
    const total = Math.max(0, Math.floor(Number(uptimeSeconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${h}h ${m}m ${s}s`;
}

function formatSeconds(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    if (total === 0) return "N/A";
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
}

function extractTargetUserID(event, args = []) {
    // 1. Reply tin nhắn của ai đó
    if (event.messageReply?.senderID) {
        return String(event.messageReply.senderID);
    }
    // 2. Mentions trên Messenger
    if (event.mentions && typeof event.mentions === "object") {
        if (Array.isArray(event.mentions) && event.mentions.length > 0) {
            const first = event.mentions[0];
            const id = first?.id ?? first?.userID ?? first?.uid;
            if (id != null) return String(id);
        } else {
            const keys = Object.keys(event.mentions);
            if (keys.length > 0) return String(keys[0]);
        }
    }
    // 3. Truyền UID số trực tiếp
    for (const arg of args) {
        const clean = String(arg).replace(/[<@!>]/g, "").trim();
        if (/^\d{5,20}$/.test(clean)) return clean;
    }
    return null;
}

function getMentionedUserIDs(event) {
    const ids = [];
    if (!event.mentions || typeof event.mentions !== "object") return ids;
    if (Array.isArray(event.mentions)) {
        for (const m of event.mentions) {
            const id = m?.id ?? m?.userID ?? m?.uid;
            if (id != null) ids.push(String(id));
        }
    } else {
        for (const key of Object.keys(event.mentions)) {
            ids.push(String(key));
        }
    }
    return Array.from(new Set(ids));
}

function stripMentions(text) {
    return String(text || "").replace(/@[^\s]+/g, "").replace(/\s+/g, " ").trim();
}

const ANSI = {
    reset: "\x1b[0m",
    dim: "\x1b[2m",
    bold: "\x1b[1m",
    red: "\x1b[31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    magenta: "\x1b[35m",
    cyan: "\x1b[36m",
    gray: "\x1b[90m"
};

function logBot(tag, message, color = ANSI.cyan) {
    console.log(`${ANSI.gray}[ ${formatClock()} ]${ANSI.reset} ${color}[ ${tag} ]${ANSI.reset} ${message}`);
}

module.exports = {
    TIME_ZONE,
    getVietnamDateParts,
    formatDateTime,
    formatClock,
    formatDateKey,
    formatUptime,
    formatShortUptime,
    formatSeconds,
    extractTargetUserID,
    getMentionedUserIDs,
    stripMentions,
    ANSI,
    logBot
};
