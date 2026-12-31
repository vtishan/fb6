module.exports = {
    name: "time",
    description: "Xem ngày giờ hiện tại theo giờ Việt Nam và quốc tế",
    category: "Tiện ích",
    aliases: ["gio", "now"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const now = new Date();
        const fmt = (tz) => now.toLocaleString("vi-VN", { timeZone: tz, hour12: false });
        return ctx.reply(
            `🕒 GIỜ HIỆN TẠI\n` +
            `━━━━━━━━━━━━━━\n` +
            `🇻🇳 Việt Nam: ${fmt("Asia/Ho_Chi_Minh")}\n` +
            `🇯🇵 Nhật Bản: ${fmt("Asia/Tokyo")}\n` +
            `🇰🇷 Hàn Quốc: ${fmt("Asia/Seoul")}\n` +
            `🇬🇧 London: ${fmt("Europe/London")}\n` +
            `🇺🇸 New York: ${fmt("America/New_York")}`
        );
    }
};
