const { getAntiConfig, setAntiConfig } = require("../../utils/anti");

module.exports = {
    name: "antiout",
    description: "Bật/tắt chế độ chống rời nhóm (tự động kéo lại)",
    category: "Quản trị",
    aliases: ["camout"],
    cooldown: 3,
    permissions: 1,

    async execute(ctx) {
        const { event, args, reply } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        const sub = args[0]?.toLowerCase();
        const cur = getAntiConfig(event.threadID).antiout;
        const next = sub === "on" || sub === "bat" ? true : (sub === "off" || sub === "tat" ? false : !cur);
        setAntiConfig(event.threadID, "antiout", next);
        return reply(next
            ? "🛡️ Đã BẬT chống rời nhóm (antiout)! Đứa nào out tự ý là bot kéo cổ lại."
            : "🟢 Đã TẮT chống rời nhóm (antiout).");
    }
};
