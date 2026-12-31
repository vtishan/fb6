const { checkPermission, isDeveloper } = require("../../utils/permissions");
const { isAdmin } = require("../../utils/settings");

module.exports = {
    name: "kickndfb",
    description: "Lọc và kick toàn bộ tài khoản Facebook bị khóa/xóa (Người dùng Facebook)",
    category: "Quản trị",
    aliases: ["locndfb", "kickdie"],
    cooldown: 10,
    permissions: 1,

    async execute(ctx) {
        const { api, event, botID, reply } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        const threadID = String(event.threadID);
        const senderID = String(event.senderID);

        let info = null;
        try {
            info = await api.getThreadInfo(threadID, { forceRefresh: true });
        } catch {
            info = await api.getThreadInfo(threadID).catch(() => null);
        }
        if (!isDeveloper(senderID) && !(await checkPermission(api, threadID, senderID, 1, info))) {
            return reply("⛔ Có cái nịt quyền mà đòi lọc acc die! Xin QTV đi cưng 🤡");
        }

        const adminSet = new Set(
            (info?.adminIDs || []).map((a) => String(typeof a === "object" ? (a?.id ?? a?.userID) : a))
        );
        if (botID && !adminSet.has(String(botID))) {
            return reply("❌ Bot chưa là Quản trị viên nhóm nên không thể kick!");
        }

        const members = Array.isArray(info?.participantIDs) ? info.participantIDs.map(String) : [];
        if (!members.length) return reply("❌ Không lấy được danh sách thành viên.");

        const statusMsg = await reply(`⏳ Đang quét ${members.length} thành viên để tìm tài khoản bị khóa/xóa...`);
        const deadIDs = [];
        for (const uid of members) {
            if (uid === String(botID) || isDeveloper(uid) || isAdmin(uid) || adminSet.has(uid)) continue;
            try {
                const data = await api.getUserInfo(uid);
                const user = data?.[uid] || Object.values(data || {})[0];
                const name = String(user?.name || "").trim().toLowerCase();
                if (!user || name === "người dùng facebook" || name === "facebook user") {
                    deadIDs.push(uid);
                }
            } catch {}
        }

        if (!deadIDs.length) {
            if (statusMsg?.messageID) api.unsendMessage(statusMsg.messageID, { threadID, isGroup: true }).catch(() => {});
            return reply("✨ Nhóm sạch bong, không có tài khoản Facebook bị khóa/xóa nào!");
        }

        let kicked = 0;
        let failed = 0;
        for (const uid of deadIDs) {
            try {
                await api.removeUserFromGroup(uid, threadID);
                kicked++;
                await new Promise((r) => setTimeout(r, 700));
            } catch {
                failed++;
            }
        }
        if (statusMsg?.messageID) api.unsendMessage(statusMsg.messageID, { threadID, isGroup: true }).catch(() => {});
        return reply(`🧹 Đã lọc xong!\n• Tìm thấy: ${deadIDs.length} acc die\n• Đã kick: ${kicked}\n• Thất bại: ${failed}`);
    }
};
