const { extractTargetUserID } = require("../../utils/format");
const { checkPermission, isDeveloper } = require("../../utils/permissions");
const { isAdmin } = require("../../utils/settings");

function getAdminSet(info) {
    const set = new Set();
    if (Array.isArray(info?.adminIDs)) {
        for (const a of info.adminIDs) {
            const id = typeof a === "object" ? (a?.id ?? a?.userID) : a;
            if (id != null) set.add(String(id));
        }
    }
    return set;
}

module.exports = {
    name: "kick",
    description: "Đá thành viên ra khỏi nhóm Messenger",
    category: "Quản trị",
    aliases: [],
    usage: [
        "{prefix}kick @user [lý do] — Đá thành viên được tag",
        "{prefix}kick <UID> [lý do] — Đá thành viên theo UID",
        "Reply tin nhắn kèm {prefix}kick [lý do] — Đá người gửi tin đó"
    ],
    cooldown: 5,
    permissions: 1, // QTV nhóm / NDH / Admin Bot / Developer

    async execute(ctx) {
        const { api, event, args, reply, getUserName, botID, prefix } = ctx;
        if (!event.isGroup) {
            return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        }

        const threadID = String(event.threadID);
        const senderID = String(event.senderID);
        const isDev = isDeveloper(senderID);

        let threadInfo = null;
        try {
            threadInfo = await api.getThreadInfo(threadID, { forceRefresh: true });
        } catch {
            threadInfo = await api.getThreadInfo(threadID).catch(() => null);
        }

        if (!isDev) {
            const allowed = await checkPermission(api, threadID, senderID, 1, threadInfo);
            if (!allowed) {
                return reply("⛔ Có cái nịt quyền mà đòi kick người ta! Xin QTV đi cưng 🤡");
            }
        }

        const targetID = extractTargetUserID(event, args);
        if (!targetID) {
            return reply(`⚠️ Tag mặt đứa nào cần bay màu đi bạn ơi!\nVí dụ: ${prefix}kick @User Tội hít thở`);
        }

        const targetStr = String(targetID);
        const adminSet = getAdminSet(threadInfo);
        if (targetStr === String(botID)) {
            return reply("😤 Đá tao ai hầu tụi bay? Mơ đi cưng!");
        }
        if (targetStr === senderID) {
            return reply("🤡 Tự đá chính mình? Out nhóm cho nhanh đỡ tốn lệnh!");
        }
        if (isDeveloper(targetStr)) {
            const kingLines = [
                "👑 To gan! M tuổi gì mà đòi kick VUA?!",
                "👑 Quỳ xuống xin lỗi BỆ HẠ mau! Không thể kick VUA!",
                "👑 Láo nháo! Đòi phế truất VUA à, còn non lắm cưng!"
            ];
            return reply(kingLines[Math.floor(Math.random() * kingLines.length)]);
        }
        if (!isDev && isAdmin(targetStr)) {
            return reply("🛡️ Ông này phe trên rồi, tao hổng dám đụng đâu!");
        }
        if (!isDev && adminSet.has(targetStr)) {
            return reply("🛡️ QTV nhóm đấy ba ơi, đá ổng ổng đấm lại tao chết!");
        }

        const reasonParts = args.filter((a) => !a.includes(targetStr) && !a.startsWith("@"));
        const reason = reasonParts.join(" ").trim() || "Tại VUA/QTV thích thế 🤡";
        const targetName = await getUserName(targetStr);

        try {
            await api.removeUserFromGroup(targetStr, threadID);
            return reply(
                `👢 ĐÃ TIỄN LÊN ĐƯỜNG\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Nạn nhân: ${targetName} (${targetStr})\n` +
                `• Tội danh: ${reason}\n` +
                `• Chúc bạn đi mạnh khỏe, đừng quay lại nha 💨`
            );
        } catch (err) {
            return reply(`❌ Đá hụt ${targetName} rồi: ${err.message}\n(Cho bot lên QTV đi rồi muốn đá ai tao đá giùm cho 😎)`);
        }
    }
};
