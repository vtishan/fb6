const fs = require("node:fs");
const path = require("node:path");

const DATA_PATH = path.join(__dirname, "..", "data", "checktt.json");

let store = null;
let saveTimer = null;

function getVNDateParts(date = new Date()) {
    const fmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    });
    const [y, m, d] = fmt.format(date).split("-").map(Number);
    return { y, m, d };
}

/**
 * Trả về khóa tuần ISO (VD: "2026-W53") theo giờ Việt Nam (reset mỗi thứ Hai 00:00).
 */
function getWeekKeyVN(date = new Date()) {
    const { y, m, d } = getVNDateParts(date);
    const utc = new Date(Date.UTC(y, m - 1, d));
    const dayNum = utc.getUTCDay() || 7; // Thứ 2 = 1 ... Chủ nhật = 7
    utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
    return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function loadStore() {
    if (store) return store;
    try {
        if (fs.existsSync(DATA_PATH)) {
            const raw = fs.readFileSync(DATA_PATH, "utf8");
            const parsed = raw.trim() ? JSON.parse(raw) : {};
            store = parsed && typeof parsed === "object" ? parsed : {};
            return store;
        }
    } catch {}
    store = {};
    return store;
}

function flushChecktt() {
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
    }
    if (!store) return;
    try {
        fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
        fs.writeFileSync(DATA_PATH, JSON.stringify(store, null, 2), "utf8");
    } catch {}
}

function scheduleSave() {
    if (saveTimer) return;
    saveTimer = setTimeout(flushChecktt, 5000);
    saveTimer.unref?.();
}

function ensureThreadEntry(threadID) {
    const data = loadStore();
    const key = String(threadID);
    const currentWeek = getWeekKeyVN();
    let entry = data[key];
    if (!entry || typeof entry !== "object" || entry.weekKey !== currentWeek) {
        entry = {
            weekKey: currentWeek,
            total: 0,
            members: {},
            lastResetAt: Date.now()
        };
        data[key] = entry;
        scheduleSave();
    }
    if (!entry.members || typeof entry.members !== "object") entry.members = {};
    if (typeof entry.total !== "number") entry.total = 0;
    return entry;
}

function recordInteraction(threadID, userID) {
    if (!threadID || !userID) return;
    const entry = ensureThreadEntry(threadID);
    const uid = String(userID);
    entry.members[uid] = (Number(entry.members[uid]) || 0) + 1;
    entry.total += 1;
    scheduleSave();
}

function getThreadStats(threadID) {
    const entry = ensureThreadEntry(threadID);
    return {
        weekKey: entry.weekKey,
        total: entry.total,
        members: { ...entry.members },
        lastResetAt: entry.lastResetAt
    };
}

function resetThreadStats(threadID) {
    const data = loadStore();
    const key = String(threadID);
    data[key] = {
        weekKey: getWeekKeyVN(),
        total: 0,
        members: {},
        lastResetAt: Date.now()
    };
    flushChecktt();
    return data[key];
}

module.exports = {
    getWeekKeyVN,
    recordInteraction,
    getThreadStats,
    resetThreadStats,
    flushChecktt
};
