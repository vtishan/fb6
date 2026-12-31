const afkMap = new Map(); // `${threadID}:${userID}` -> { reason, at }

function setAFK(threadID, userID, reason = "Bận tí nha") {
    const key = `${threadID}:${userID}`;
    afkMap.set(key, { reason: String(reason || "Bận tí nha").slice(0, 120), at: Date.now() });
}

function clearAFK(threadID, userID) {
    const key = `${threadID}:${userID}`;
    const prev = afkMap.get(key) || null;
    if (prev) afkMap.delete(key);
    return prev;
}

function getAFK(threadID, userID) {
    return afkMap.get(`${threadID}:${userID}`) || null;
}

function formatDuration(ms) {
    const sec = Math.max(1, Math.floor(ms / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}h ${m}p ${s}s`;
    if (m > 0) return `${m}p ${s}s`;
    return `${s}s`;
}

async function handleAFKEvent(ctx) {
    const { event, reply, getUserName } = ctx;
    if (!event.isGroup || !event.threadID || !event.senderID) return;
    const threadID = String(event.threadID);
    const senderID = String(event.senderID);

    // 1. Người đang AFK nhắn lại -> gỡ trạng thái AFK
    const own = clearAFK(threadID, senderID);
    if (own) {
        const name = await getUserName(senderID);
        reply(`👋 Chào mừng ${name} quay lại sau ${formatDuration(Date.now() - own.at)} AFK!`).catch(() => {});
    }

    // 2. Nếu tag/reply người đang AFK -> nhắc nhẹ
    const mentioned = new Set();
    if (event.mentions && !Array.isArray(event.mentions)) {
        for (const uid of Object.keys(event.mentions)) mentioned.add(String(uid));
    }
    if (event.messageReply?.senderID) mentioned.add(String(event.messageReply.senderID));
    mentioned.delete(senderID);

    for (const uid of mentioned) {
        const info = getAFK(threadID, uid);
        if (!info) continue;
        const name = await getUserName(uid);
        reply(`💤 ${name} đang AFK (${formatDuration(Date.now() - info.at)})\n• Lý do: ${info.reason}`).catch(() => {});
        break;
    }
}

module.exports = { setAFK, clearAFK, getAFK, handleAFKEvent, formatDuration };
