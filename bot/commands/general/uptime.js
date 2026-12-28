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
            `⚙️ TRẠNG THÁI HỆ THỐNG BOT\n` +
            `━━━━━━━━━━━━━━\n` +
            `⏱️ Hoạt động: ${uptimeStr}\n` +
            `💾 RAM: Heap ${heapUsedMB} MB | RSS ${rssMB} MB\n` +
            `🖥️ Máy chủ: ${freeMemGB}/${totalMemGB} GB trống\n` +
            `💻 Nền tảng: ${os.type()} (${os.arch()}) | Node ${process.version}\n` +
            `📦 Tổng lệnh: ${bot.commands.size} | Nhóm đã thấy: ${bot.activeThreads.size}\n` +
            `🕒 Giờ VN: ${currentTime}`
        );
    }
};
