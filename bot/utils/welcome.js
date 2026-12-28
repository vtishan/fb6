const { getWelcomeConfig, isBanned } = require("./settings");
const { formatDateTime, logBot, ANSI } = require("./format");

/**
 * Tạo nội dung văn bản chào mừng thành viên mới trong nhóm Messenger
 */
function buildWelcomeText({ userName, userID, threadName, memberCount, customMessage = null }) {
    const now = formatDateTime(new Date());

    let description;
    if (customMessage && customMessage.trim()) {
        description = customMessage
            .replace(/{user}/g, userName)
            .replace(/{username}/g, userName)
            .replace(/{server}/g, threadName)
            .replace(/{thread}/g, threadName)
            .replace(/{memberCount}/g, String(memberCount));
    } else {
        description =
            `✨ Xin chào ${userName}, chào mừng bạn đã gia nhập nhóm ${threadName}!\n` +
            `Chúc bạn có những phút giây giao lưu, trò chuyện thật vui vẻ nhé! 💖`;
    }

    return (
        `🎉 THÀNH VIÊN MỚI THAM GIA 🎉\n` +
        `━━━━━━━━━━━━━━\n` +
        `${description}\n\n` +
        `👤 Thành viên: ${userName}\n` +
        `🆔 UID: ${userID}\n` +
        `📊 Thứ tự thành viên: #${memberCount}\n` +
        `⏰ Thời gian: ${now}`
    );
}

/**
 * Lấy danh sách thành viên vừa vào nhóm từ event fb6
 */
function extractAddedParticipants(event) {
    const added =
        event.logMessageData?.addedParticipants ||
        event.logMessageData?.added_participants ||
        event.addedParticipants ||
        event.participants ||
        [];
    if (!Array.isArray(added)) return [];
    return added
        .map((p) => {
            if (typeof p === "string" || typeof p === "number") return { userID: String(p), name: null };
            const uid = p.userFbId ?? p.userID ?? p.userId ?? p.id;
            if (!uid) return null;
            return { userID: String(uid), name: p.fullName ?? p.name ?? null };
        })
        .filter(Boolean);
}

/**
 * Xử lý sự kiện thành viên mới vào nhóm (đồng thời auto-kick nếu bị ban trong nhóm)
 */
async function handleMemberJoin(bot, event) {
    const threadID = event.threadID;
    if (!threadID) return false;

    const added = extractAddedParticipants(event);
    if (added.length === 0) return false;

    const config = getWelcomeConfig(threadID);
    const info = await bot.api.getThreadInfo(threadID).catch(() => null);
    const threadName = info?.threadName || info?.name || "nhóm chat";
    const memberCount = info?.participantIDs?.length || 0;

    for (const member of added) {
        if (String(member.userID) === String(bot.botID)) continue;

        // Auto-kick nếu người này đang trong danh sách ban local của nhóm
        if (isBanned(threadID, member.userID)) {
            try {
                await bot.api.removeUserFromGroup(member.userID, threadID);
                await bot.api.sendMessage(
                    `⛔ ${member.name || member.userID} đang trong danh sách CẤM của nhóm nên bot đã tự động mời ra!`,
                    threadID
                );
                logBot("AUTO KICK BAN", `${member.userID} tại ${threadID}`, ANSI.yellow);
            } catch (err) {
                logBot("AUTO KICK LỖI", err.message, ANSI.red);
            }
            continue;
        }

        if (!config.enabled) continue;

        const userName = member.name || (await bot.getUserName(member.userID));
        const text = buildWelcomeText({
            userName,
            userID: member.userID,
            threadName,
            memberCount: memberCount || "?",
            customMessage: config.message
        });

        try {
            await bot.sendTracked(text, threadID);
            logBot("WELCOME", `Chào mừng ${userName} vào ${threadName}`, ANSI.green);
        } catch (err) {
            logBot("WELCOME LỖI", err.message, ANSI.red);
        }
    }

    return true;
}

module.exports = {
    buildWelcomeText,
    extractAddedParticipants,
    handleMemberJoin
};
