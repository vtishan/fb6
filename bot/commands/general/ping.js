module.exports = {
    name: "ping",
    description: "Kiểm tra độ trễ phản hồi của Bot",
    category: "Hệ thống",
    aliases: ["p"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, reply } = ctx;
        const eventTs = Number(event.timestamp ?? event.time);
        const now = Date.now();
        const diff = Number.isFinite(eventTs) && eventTs > 0 ? Math.max(0, now - eventTs) : null;

        const start = Date.now();
        await reply(
            `🏓 PONG!\n` +
            `━━━━━━━━━━━━━━\n` +
            `⚡ Độ trễ nhận tin: ${diff != null ? `${diff}ms` : "Đang online"}\n` +
            `🔄 Trạng thái: Hoạt động ổn định`
        );
        const sendTime = Date.now() - start;
        console.log(`[BOT PING] Phản hồi trong ${sendTime}ms`);
    }
};
