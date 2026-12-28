const { getRecentLogs, getTotalLogCount } = require("../../utils/logBuffer");

module.exports = {
    name: "term",
    description: "Xem các dòng log đang chạy gần nhất trên terminal — Chỉ Developer",
    category: "Developer",
    aliases: ["logs", "console", "log"],
    cooldown: 2,
    permissions: 4, // Developer

    async execute(ctx) {
        const { args, reply } = ctx;
        const count = Math.max(1, Math.min(60, parseInt(args[0], 10) || 20));
        const recent = getRecentLogs(count);

        if (!recent.length) {
            return reply("📟 Terminal chưa có dòng log nào được ghi nhận.");
        }

        let body = recent.join("\n");
        if (body.length > 1800) {
            body = `… (cắt bớt)\n${body.slice(-1800)}`;
        }

        return reply(
            `📟 TERMINAL LOG (${recent.length}/${getTotalLogCount()} dòng)\n` +
            `━━━━━━━━━━━━━━\n` +
            `${body}`
        );
    }
};
