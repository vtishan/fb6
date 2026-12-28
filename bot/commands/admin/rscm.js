module.exports = {
    name: "rscm",
    description: "Tải lại và cập nhật toàn bộ hệ thống lệnh bot (Chỉ dành cho ADMIN BOT)",
    category: "Quản trị",
    aliases: ["reload", "reloadcmd", "reloadcommands"],
    cooldown: 5,
    permissions: 3, // ADMIN BOT

    async execute(ctx) {
        const { bot, reply } = ctx;
        const result = bot.reloadCommands();
        let msg = `✅ ĐÃ TẢI LẠI BỘ LỆNH THÀNH CÔNG!\n• Tổng số lệnh: ${result.loadedCount} lệnh.`;
        if (result.errors.length > 0) {
            msg += `\n⚠️ Một số file lỗi:\n${result.errors.slice(0, 5).join("\n")}`;
        }
        return reply(msg);
    }
};
