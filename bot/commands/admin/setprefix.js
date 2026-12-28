const { setPrefix, getPrefix } = require("../../utils/settings");

module.exports = {
    name: "setprefix",
    description: "Thay đổi tiền tố (prefix) lệnh cho cuộc trò chuyện này",
    category: "Quản trị",
    aliases: ["prefix"],
    cooldown: 5,
    permissions: 1, // QTV nhóm

    async execute(ctx) {
        const { event, args, reply } = ctx;
        const newPrefix = args[0]?.trim();
        if (!newPrefix || newPrefix.length > 5) {
            const current = getPrefix(event.threadID);
            return reply(
                `⚠️ Vui lòng nhập tiền tố mới (tối đa 5 ký tự)!\n` +
                `• Tiền tố hiện tại: ${current}\n` +
                `• Ví dụ: ${current}setprefix .`
            );
        }

        setPrefix(event.threadID, newPrefix);
        return reply(`✅ Đã đổi tiền tố của cuộc trò chuyện thành: ${newPrefix}\n👉 Ví dụ: ${newPrefix}ping, ${newPrefix}help`);
    }
};
