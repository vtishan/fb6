const fs = require("node:fs");
const path = require("node:path");
const { logBot, ANSI } = require("./format");

const trollFilePath = path.join(__dirname, "../data/troll.json");

function loadTrollData() {
    try {
        if (fs.existsSync(trollFilePath)) {
            const raw = fs.readFileSync(trollFilePath, "utf8");
            return raw.trim() ? JSON.parse(raw) : {};
        }
    } catch (e) {
        console.error("[TROLL] Lỗi đọc troll.json:", e.message);
    }
    return {};
}

function saveTrollData(data) {
    try {
        fs.mkdirSync(path.dirname(trollFilePath), { recursive: true });
        fs.writeFileSync(trollFilePath, JSON.stringify(data, null, 2), "utf8");
    } catch (e) {
        console.error("[TROLL] Lỗi lưu troll.json:", e.message);
    }
}

function setTroll(threadID, userID, emoji) {
    const data = loadTrollData();
    const tKey = String(threadID);
    if (!data[tKey]) data[tKey] = {};
    data[tKey][String(userID)] = emoji;
    saveTrollData(data);
    return true;
}

function removeTroll(threadID, userID) {
    const data = loadTrollData();
    const tKey = String(threadID);
    const uKey = String(userID);
    if (data[tKey] && data[tKey][uKey]) {
        delete data[tKey][uKey];
        if (Object.keys(data[tKey]).length === 0) delete data[tKey];
        saveTrollData(data);
        return true;
    }
    return false;
}

function getTroll(threadID, userID) {
    const data = loadTrollData();
    return data[String(threadID)]?.[String(userID)] || null;
}

function listTrolls(threadID) {
    const data = loadTrollData();
    return data[String(threadID)] || {};
}

function clearTrolls(threadID) {
    const data = loadTrollData();
    const tKey = String(threadID);
    if (data[tKey]) {
        delete data[tKey];
        saveTrollData(data);
        return true;
    }
    return false;
}

/**
 * Tự động thả icon cảm xúc vào tin nhắn của người bị troll trong nhóm Messenger
 */
async function handleTrollReaction(api, event, botID) {
    if (!event || !event.threadID || !event.senderID || !event.messageID) return false;
    if (String(event.senderID) === String(botID)) return false;

    const emoji = getTroll(event.threadID, event.senderID);
    if (!emoji) return false;

    try {
        await api.setMessageReaction(emoji, event.messageID, {
            threadID: event.threadID,
            isGroup: Boolean(event.isGroup),
            isE2EE: Boolean(event.isE2EE),
            senderID: event.senderID
        });
        logBot("TROLL", `Đã thả icon ${emoji} vào tin nhắn của ${event.senderID} tại ${event.threadID}`, ANSI.magenta);
        return true;
    } catch (err) {
        logBot("TROLL LỖI", `Không thể thả icon ${emoji}: ${err.message}`, ANSI.red);
        return false;
    }
}

module.exports = {
    setTroll,
    removeTroll,
    getTroll,
    listTrolls,
    clearTrolls,
    handleTrollReaction
};
