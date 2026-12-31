const { setAFK } = require("../../utils/afk");

module.exports = {
    name: "afk",
    description: "Bật chế độ vắng mặt (bot tự nhắc khi có người tag/reply bạn)",
    category: "Tiện ích",
    aliases: ["busy", "vangmat"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh AFK chỉ dùng trong nhóm chat!");
        const reason = args.join(" ").trim() || "Đi nấu mì tí nha";
        setAFK(event.threadID, event.senderID, reason);
        const name = await getUserName(event.senderID);
        return reply(`💤 ${name} đã bật chế độ AFK!\n• Lý do: ${reason}\n(Nhắn tin bất kỳ để tự động tắt AFK)`);
    }
};
