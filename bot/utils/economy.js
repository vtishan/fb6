const fs = require("node:fs");
const path = require("node:path");

const DATA_PATH = path.join(__dirname, "..", "data", "economy.json");
const STARTING_COINS = 1000;

let store = null;
let saveTimer = null;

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

function flushEconomy() {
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
    saveTimer = setTimeout(flushEconomy, 3000);
    saveTimer.unref?.();
}

function ensureUser(userID) {
    const data = loadStore();
    const uid = String(userID);
    if (!data[uid] || typeof data[uid] !== "object") {
        data[uid] = { money: STARTING_COINS, lastDaily: 0 };
        scheduleSave();
    }
    if (!Number.isFinite(data[uid].money)) data[uid].money = STARTING_COINS;
    return data[uid];
}

function getMoney(userID) {
    return ensureUser(userID).money;
}

function addMoney(userID, amount) {
    const u = ensureUser(userID);
    u.money = Math.max(0, Math.floor(u.money + Number(amount || 0)));
    scheduleSave();
    return u.money;
}

function setMoney(userID, amount) {
    const u = ensureUser(userID);
    u.money = Math.max(0, Math.floor(Number(amount || 0)));
    scheduleSave();
    return u.money;
}

function claimDaily(userID, reward = 500) {
    const u = ensureUser(userID);
    const now = Date.now();
    const cooldown = 24 * 60 * 60 * 1000;
    if (u.lastDaily && now - u.lastDaily < cooldown) {
        return { ok: false, remainMs: cooldown - (now - u.lastDaily), money: u.money };
    }
    u.lastDaily = now;
    u.money += reward;
    scheduleSave();
    return { ok: true, reward, money: u.money };
}

function parseBet(raw, balance) {
    const s = String(raw || "").trim().toLowerCase();
    if (!s) return null;
    if (s === "all" || s === "max") return balance > 0 ? balance : null;
    if (s === "half") return balance >= 2 ? Math.floor(balance / 2) : null;
    const n = parseInt(s, 10);
    if (!Number.isSafeInteger(n) || n <= 0) return null;
    return n;
}

function formatMoney(n) {
    return `${Number(n || 0).toLocaleString("vi-VN")}$`;
}

module.exports = {
    getMoney,
    addMoney,
    setMoney,
    claimDaily,
    parseBet,
    formatMoney,
    flushEconomy
};
