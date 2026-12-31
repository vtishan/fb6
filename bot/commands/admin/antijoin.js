const { getAntiConfig, setAntiConfig } = require("../../utils/anti");

module.exports = {
    name: "antijoin",
    description: "Bật/tắt chế độ chống người mới vào nhóm (tự động kick)",
    category: "Quản trị",
    aliases: ["camvao"],
    cooldown: 3,
    permissions: 1,

    async execute(ctx) {
        const { event, args, reply } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        const sub = args[0]?.toLowerCase();
        const cur = getAntiConfig(event.threadID).antijoin;
        const next = sub === "on" || sub === "bat" ? true : (sub === "off" || sub === "tat" ? false : !cur);
        setAntiConfig(event.threadID, "antijoin", next);
        return reply(next
            ? "🛡️ Đã BẬT chống vào nhóm (antijoin)! Ai vào là bot tự sút ra."
            : "🟢 Đã TẮT chống vào nhóm (antijoin).");
    }
};
