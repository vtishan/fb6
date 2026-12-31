const os = require("node:os");
const { formatUptime, formatDateTime } = require("../../utils/format");

module.exports = {
    name: "uptime",
    description: "Xem thời gian hoạt động và trạng thái hệ thống bot",
    category: "Hệ thống",
    aliases: ["upt"],
    cooldown: 5,
    permissions: 0,

    async execute(ctx) {
        const { bot, reply } = ctx;
        const uptimeStr = formatUptime(process.uptime());
        const mem = process.memoryUsage();
        const heapUsedMB = (mem.heapUsed / 1024 / 1024).toFixed(2);
        const rssMB = (mem.rss / 1024 / 1024).toFixed(2);
        const totalMemGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
        const freeMemGB = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);
        const currentTime = formatDateTime(new Date());

        return reply(
            `⚙️ SỨC KHỎE CỦA BOTGAY\n` +
            `━━━━━━━━━━━━━━\n` +
            `⏱️ Chưa sập được: ${uptimeStr}\n` +
            `💾 Não (RAM): ${heapUsedMB} MB | Tổng: ${rssMB} MB\n` +
            `🖥️ Ổ chứa muối: ${freeMemGB}/${totalMemGB} GB trống\n` +
            `💻 Hệ điều hành: ${os.type()} (${os.arch()}) | Node ${process.version}\n` +
            `📦 Kho chiêu trò: ${bot.commands.size} lệnh | Đang hóng: ${bot.activeThreads.size} box\n` +
            `🕒 Giờ Đông Lào: ${currentTime}`
        );
    }
};
