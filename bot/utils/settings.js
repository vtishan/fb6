const fs = require("node:fs");
const path = require("node:path");

const dataDir = path.join(__dirname, "../data");
const settingsPath = path.join(dataDir, "settings.json");
const bannedPath = path.join(dataDir, "banned.json");
const configPath = path.join(__dirname, "../config.json");

function ensureJsonFile(filePath, fallback) {
    try {
        if (!fs.existsSync(filePath)) {
            fs.mkdirSync(path.dirname(filePath), { recursive: true });
            fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), "utf8");
        }
    } catch {}
}

function readJsonSafe(filePath, fallback) {
    try {
        if (fs.existsSync(filePath)) {
            const raw = fs.readFileSync(filePath, "utf8");
            return raw.trim() ? JSON.parse(raw) : fallback;
        }
    } catch (e) {
        console.error(`[BOT SETTINGS] Lỗi đọc ${path.basename(filePath)}:`, e.message);
    }
    return fallback;
}

function writeJsonSafe(filePath, data) {
    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
    } catch (e) {
        console.error(`[BOT SETTINGS] Lỗi lưu ${path.basename(filePath)}:`, e.message);
    }
}

function getConfig() {
    const fallback = {
        BOTNAME: "An Thuyên",
        PREFIX: "!",
        ADMINBOT: [],
        NDH: [],
        GROQ_API_KEY: "",
        adminOnly: false,
        qtvOnly: false,
        allowDirectMessage: true,
        reactDislikeToUnsend: true,
        groupWatcherEnabled: true,
        groupWatcherIntervalMs: 3000,
        mediaPrewarmEnabled: true,
        mediaPrewarmPerCategory: 0,
        mediaPrewarmBatchSize: 5,
        mediaPrewarmBatchDelayMs: 60000,
        mediaPrewarmIntervalMs: 20000
    };
    const cfg = readJsonSafe(configPath, fallback);
    return { ...fallback, ...cfg };
}

function getSettings() {
    ensureJsonFile(settingsPath, { threads: {}, admins: [], ndh: [], adminOnly: false, qtvOnly: false });
    const data = readJsonSafe(settingsPath, {});
    return {
        threads: data.threads || {},
        admins: Array.isArray(data.admins) ? data.admins.map(String) : [],
        ndh: Array.isArray(data.ndh) ? data.ndh.map(String) : [],
        adminOnly: Boolean(data.adminOnly),
        qtvOnly: Boolean(data.qtvOnly)
    };
}

function saveSettings(data) {
    writeJsonSafe(settingsPath, data);
}

function ensureThread(settings, threadID) {
    const key = String(threadID);
    if (!settings.threads) settings.threads = {};
    if (!settings.threads[key]) settings.threads[key] = {};
    return settings.threads[key];
}

function getPrefix(threadID) {
    const config = getConfig();
    const defaultPrefix = config.PREFIX || "!";
    if (!threadID) return defaultPrefix;
    const settings = getSettings();
    return settings.threads?.[String(threadID)]?.prefix || defaultPrefix;
}

function setPrefix(threadID, prefix) {
    const settings = getSettings();
    const thread = ensureThread(settings, threadID);
    thread.prefix = prefix;
    saveSettings(settings);
    return prefix;
}

function getAdmins() {
    const config = getConfig();
    const settings = getSettings();
    const cfgAdmins = (config.ADMINBOT || []).map(String);
    const setAdmins = (settings.admins || []).map(String);
    return Array.from(new Set([...cfgAdmins, ...setAdmins]));
}

function getNDH() {
    const config = getConfig();
    const settings = getSettings();
    const cfgNDH = (config.NDH || []).map(String);
    const setNDH = (settings.ndh || []).map(String);
    return Array.from(new Set([...cfgNDH, ...setNDH]));
}

function isAdmin(userID) {
    if (!userID) return false;
    return getAdmins().includes(String(userID));
}

function isNDH(userID) {
    if (!userID) return false;
    const id = String(userID);
    return getAdmins().includes(id) || getNDH().includes(id);
}

function getWelcomeConfig(threadID) {
    if (!threadID) return { enabled: true, message: null };
    const settings = getSettings();
    const welcome = settings.threads?.[String(threadID)]?.welcome;
    return {
        enabled: welcome?.enabled !== false,
        message: welcome?.message || null
    };
}

function setWelcomeConfig(threadID, welcomeData) {
    const settings = getSettings();
    const thread = ensureThread(settings, threadID);
    if (!thread.welcome) thread.welcome = { enabled: true, message: null };
    thread.welcome = { ...thread.welcome, ...welcomeData };
    saveSettings(settings);
    return thread.welcome;
}

function getAutoGreetingConfig(threadID) {
    if (!threadID) return true;
    const settings = getSettings();
    return settings.threads?.[String(threadID)]?.autoGreeting !== false;
}

function setAutoGreetingConfig(threadID, enabled) {
    const settings = getSettings();
    const thread = ensureThread(settings, threadID);
    thread.autoGreeting = Boolean(enabled);
    saveSettings(settings);
    return thread.autoGreeting;
}

function getTimeGreetingConfig(threadID) {
    if (!threadID) return true;
    const settings = getSettings();
    return settings.threads?.[String(threadID)]?.timeGreeting !== false;
}

function setTimeGreetingConfig(threadID, enabled) {
    const settings = getSettings();
    const thread = ensureThread(settings, threadID);
    thread.timeGreeting = Boolean(enabled);
    saveSettings(settings);
    return thread.timeGreeting;
}

function getBeAnhConfig(threadID) {
    if (!threadID) return true;
    const settings = getSettings();
    return settings.threads?.[String(threadID)]?.beAnh !== false;
}

function setBeAnhConfig(threadID, enabled) {
    const settings = getSettings();
    const thread = ensureThread(settings, threadID);
    thread.beAnh = Boolean(enabled);
    saveSettings(settings);
    return thread.beAnh;
}

// Quản lý danh sách ban theo từng nhóm (Messenger không có native ban, bot lưu local + auto kick)
function getBannedMap() {
    ensureJsonFile(bannedPath, {});
    return readJsonSafe(bannedPath, {});
}

function saveBannedMap(data) {
    writeJsonSafe(bannedPath, data);
}

function addBan(threadID, userID, reason = "Không có lý do", byUserID = null) {
    const data = getBannedMap();
    const tKey = String(threadID);
    if (!data[tKey]) data[tKey] = {};
    data[tKey][String(userID)] = {
        reason,
        by: byUserID ? String(byUserID) : null,
        at: Date.now()
    };
    saveBannedMap(data);
    return data[tKey][String(userID)];
}

function removeBan(threadID, userID) {
    const data = getBannedMap();
    const tKey = String(threadID);
    const uKey = String(userID);
    if (data[tKey] && data[tKey][uKey]) {
        delete data[tKey][uKey];
        if (Object.keys(data[tKey]).length === 0) delete data[tKey];
        saveBannedMap(data);
        return true;
    }
    return false;
}

function isBanned(threadID, userID) {
    const data = getBannedMap();
    return Boolean(data[String(threadID)]?.[String(userID)]);
}

function listBans(threadID) {
    const data = getBannedMap();
    return data[String(threadID)] || {};
}

module.exports = {
    getConfig,
    getSettings,
    saveSettings,
    getPrefix,
    setPrefix,
    getAdmins,
    getNDH,
    isAdmin,
    isNDH,
    getWelcomeConfig,
    setWelcomeConfig,
    getAutoGreetingConfig,
    setAutoGreetingConfig,
    getTimeGreetingConfig,
    setTimeGreetingConfig,
    getBeAnhConfig,
    setBeAnhConfig,
    getBannedMap,
    addBan,
    removeBan,
    isBanned,
    listBans
};
