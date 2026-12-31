const { addBan, removeBan, listBans, isAdmin } = require("../../utils/settings");
const { checkPermission, isDeveloper } = require("../../utils/permissions");
const { extractTargetUserID } = require("../../utils/format");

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
    name: "ban",
    description: "Cấm thành viên khỏi nhóm (mời ra + tự động đá nếu vào lại)",
    category: "Quản trị",
    aliases: ["cam", "unban"],
    usage: [
        "{prefix}ban @user|UID [lý do] — Cấm & đá thành viên khỏi nhóm",
        "{prefix}ban list — Xem danh sách thành viên đang bị cấm",
        "{prefix}ban off <UID> (hoặc {prefix}unban <UID>) — Gỡ cấm"
    ],
    cooldown: 5,
    permissions: 1, // QTV nhóm / NDH / Admin Bot / Developer

    async execute(ctx) {
        const { api, event, args, reply, getUserName, botID, cmdName, prefix } = ctx;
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
                return reply("⛔ Có cái nịt quyền mà đòi ban! Ngồi yên xem kịch đi cưng 🤡");
            }
        }

        const sub = args[0]?.toLowerCase();

        // Xem danh sách ban
        if (sub === "list") {
            const bans = listBans(threadID);
            const ids = Object.keys(bans);
            if (!ids.length) return reply("🍃 Nhóm này hiện chưa cấm thành viên nào!");
            const lines = [];
            for (let i = 0; i < ids.length; i++) {
                const name = await getUserName(ids[i]);
                lines.push(`${i + 1}. ${name} (${ids[i]}) — Lý do: ${bans[ids[i]].reason}`);
            }
            return reply(`🔨 DANH SÁCH ĐANG BỊ CẤM (${ids.length})\n━━━━━━━━━━━━━━\n${lines.join("\n")}\n\n💡 Gõ ${prefix}ban off <uid> để gỡ cấm.`);
        }

        // Gỡ ban: !unban <uid/reply> hoặc !ban off <uid/reply>
        if (cmdName === "unban" || sub === "off" || sub === "unban" || sub === "remove") {
            const targetArgs = cmdName === "unban" ? args : args.slice(1);
            const targetID = extractTargetUserID(event, targetArgs);
            if (!targetID) return reply(`⚠️ Vui lòng reply hoặc nhập UID cần gỡ cấm! Ví dụ: ${prefix}ban off <uid>`);
            const ok = removeBan(threadID, targetID);
            if (!ok) return reply(`⚠️ UID ${targetID} không có trong danh sách cấm của nhóm!`);
            const name = await getUserName(targetID);
            return reply(`✅ Đã gỡ cấm cho ${name} (${targetID})!`);
        }

        // Cấm thành viên
        const targetID = extractTargetUserID(event, args);
        if (!targetID) {
            return reply(`⚠️ Vui lòng reply tin nhắn, tag @người dùng hoặc nhập UID cần ban!\nVí dụ: ${prefix}ban @User Vi phạm nội quy`);
        }
        const targetStr = String(targetID);
        const adminSet = getAdminSet(threadInfo);
        if (targetStr === String(botID)) {
            return reply("😤 Ban tao là mất cây hài xịn nhất box đó, mơ đi!");
        }
        if (targetStr === senderID) {
            return reply("🤡 Tự phong ấn chính mình à? Thôi để tao cười phát đã!");
        }
        if (isDeveloper(targetStr)) {
            return reply("👑 Láo nháo! Đòi phong ấn VUA à?! Quỳ xuống mau!");
        }
        if (!isDev && isAdmin(targetStr)) {
            return reply("🛡️ Ông này phe trên rồi, cấm không nổi đâu!");
        }
        if (!isDev && adminSet.has(targetStr)) {
            return reply("🛡️ QTV nhóm đấy, dám ban ổng là tao bay màu trước!");
        }

        // Lấy lý do (bỏ phần UID nếu có ở đầu)
        const reasonParts = args.filter((a) => !a.includes(targetStr) && !a.startsWith("@"));
        const reason = reasonParts.join(" ").trim() || "Tại VUA/QTV ngứa mắt 🤡";

        addBan(threadID, targetStr, reason, senderID);
        const targetName = await getUserName(targetStr);

        try {
            await api.removeUserFromGroup(targetStr, threadID);
            return reply(
                `🔨 ĐÃ PHONG ẤN VÀO LÃNH CUNG\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Nạn nhân: ${targetName} (${targetStr})\n` +
                `• Tội danh: ${reason}\n` +
                `• Vào lại tao lại sút tiếp, đừng thử thách sự kiên nhẫn 😎`
            );
        } catch (err) {
            return reply(
                `⚠️ Đã ghi tên ${targetName} (${targetStr}) vào sổ đen (Tội: ${reason}),\n` +
                `nhưng chưa sút được ngay: ${err.message}`
            );
        }
    }
};
