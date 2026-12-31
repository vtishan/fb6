const { getSettings, saveSettings, getAdmins, getNDH, isAdmin } = require("../../utils/settings");
const { isDeveloper } = require("../../utils/permissions");
const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "admin",
    description: "Quản lý và cấu hình ADMIN BOT, NGƯỜI HỖ TRỢ (NDH) và chế độ hoạt động",
    category: "Quản trị",
    aliases: ["ad"],
    cooldown: 3,
    permissions: 2, // NDH hoặc Admin Bot

    async execute(ctx) {
        const { args, event, reply, getUserName, prefix } = ctx;
        const sub = args[0]?.toLowerCase();
        const settings = getSettings();
        const authorID = String(event.senderID);

        if (!sub || sub === "list") {
            const adminIds = getAdmins();
            const ndhIds = getNDH();

            const formatList = async (ids) => {
                if (!ids.length) return "  (Chưa có ai)";
                const lines = [];
                for (let i = 0; i < ids.length; i++) {
                    const name = await getUserName(ids[i]);
                    lines.push(`  ${i + 1}. ${name} (${ids[i]})`);
                }
                return lines.join("\n");
            };

            const adminText = await formatList(adminIds);
            const ndhText = await formatList(ndhIds);

            return reply(
                `👑 DANH SÁCH BAN QUẢN TRỊ BOT\n` +
                `━━━━━━━━━━━━━━\n` +
                `🛡️ ADMIN BOT:\n${adminText}\n\n` +
                `🤝 NGƯỜI HỖ TRỢ (NDH):\n${ndhText}\n\n` +
                `⚙️ Chế độ:\n` +
                `• Admin Only: ${settings.adminOnly ? "BẬT" : "TẮT"}\n` +
                `• QTV Only: ${settings.qtvOnly ? "BẬT" : "TẮT"}\n\n` +
                `💡 Lệnh: ${prefix}admin [list|add|remove|addndh|removendh|only|qtvonly]`
            );
        }

        // Thay đổi quyền chỉ dành cho Admin Bot (Level 3) hoặc Developer (Level 4)
        if (!isAdmin(authorID) && !isDeveloper(authorID)) {
            return reply("⛔ Bạn cần là ADMIN BOT hoặc DEVELOPER để thực hiện thao tác này!");
        }

        if (sub === "only") {
            settings.adminOnly = !settings.adminOnly;
            saveSettings(settings);
            return reply(`🔔 Chế độ Admin Only đã được: ${settings.adminOnly ? "BẬT (Chỉ Admin Bot dùng bot)" : "TẮT (Mọi người đều dùng được)"}!`);
        }

        if (sub === "qtvonly") {
            settings.qtvOnly = !settings.qtvOnly;
            saveSettings(settings);
            return reply(`🔔 Chế độ QTV Only đã được: ${settings.qtvOnly ? "BẬT (Chỉ QTV nhóm/Admin dùng bot)" : "TẮT"}!`);
        }

        const targetID = extractTargetUserID(event, args.slice(1));
        if (!targetID) {
            return reply("⚠️ Vui lòng reply tin nhắn, tag @người dùng hoặc nhập UID!");
        }
        const targetName = await getUserName(targetID);

        if (sub === "add") {
            if (settings.admins.includes(targetID)) return reply(`⚠️ ${targetName} (${targetID}) đã là ADMIN BOT!`);
            settings.admins.push(targetID);
            saveSettings(settings);
            return reply(`✅ Đã thêm ${targetName} (${targetID}) làm ADMIN BOT!`);
        }

        if (sub === "remove" || sub === "rm" || sub === "del") {
            if (!settings.admins.includes(targetID)) return reply(`⚠️ ${targetName} (${targetID}) không nằm trong danh sách admin!`);
            settings.admins = settings.admins.filter((id) => id !== targetID);
            saveSettings(settings);
            return reply(`✅ Đã gỡ quyền ADMIN BOT của ${targetName} (${targetID})!`);
        }

        if (sub === "addndh") {
            if (settings.ndh.includes(targetID)) return reply(`⚠️ ${targetName} (${targetID}) đã là NGƯỜI HỖ TRỢ!`);
            settings.ndh.push(targetID);
            saveSettings(settings);
            return reply(`✅ Đã thêm ${targetName} (${targetID}) làm NGƯỜI HỖ TRỢ (NDH)!`);
        }

        if (sub === "removendh" || sub === "rmndh") {
            if (!settings.ndh.includes(targetID)) return reply(`⚠️ ${targetName} (${targetID}) không nằm trong danh sách hỗ trợ!`);
            settings.ndh = settings.ndh.filter((id) => id !== targetID);
            saveSettings(settings);
            return reply(`✅ Đã gỡ quyền NGƯỜI HỖ TRỢ của ${targetName} (${targetID})!`);
        }

        return reply("⚠️ Lệnh không hợp lệ! Dùng: list, add, remove, addndh, removendh, only, qtvonly");
    }
};
