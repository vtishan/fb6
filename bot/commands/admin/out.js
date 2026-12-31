const { isDeveloper } = require("../../utils/permissions");

module.exports = {
    name: "out",
    description: "Cho Bot rời khỏi nhóm hiện tại (hoặc theo threadID)",
    category: "Quản trị",
    aliases: ["leave", "cut"],
    cooldown: 5,
    permissions: 3, // Admin Bot hoặc 👑 VUA

    async execute(ctx) {
        const { api, event, args, botID, reply } = ctx;
        if (!isDeveloper(event.senderID) && !event.isGroup && !args[0]) {
            return reply("❌ Vui lòng chỉ định threadID hoặc dùng trong nhóm!");
        }
        const targetID = args[0] && /^\d+$/.test(args[0]) ? args[0] : String(event.threadID);
        await reply("👋 Bái bai anh em nha, bot đi đây!");
        try {
            await api.removeUserFromGroup(String(botID), targetID);
        } catch (err) {
            return reply(`❌ Không thể rời nhóm: ${err.message}`);
        }
    }
};
