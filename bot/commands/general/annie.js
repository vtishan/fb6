const { getAdmins, getPrefix } = require("../../utils/settings");
const { formatDateTime } = require("../../utils/format");

module.exports = {
    name: "annie",
    description: "Gửi tin nhắn yêu cầu hỗ trợ trực tiếp đến Chủ Bot (Admin)",
    category: "Tiện ích",
    aliases: ["support", "callad", "lienhe", "trogiup"],
    cooldown: 15,
    permissions: 0,

    async execute(ctx) {
        const { api, event, args, reply, getUserName } = ctx;
        const prefix = getPrefix(event.threadID);
        const content = args.join(" ").trim();

        if (!content) {
            return reply(
                `⚠️ Vui lòng nhập nội dung cần hỗ trợ!\n` +
                `👉 Ví dụ: ${prefix}annie Bot ơi lệnh nhạc bị lỗi rồi, hỗ trợ mình với!`
            );
        }

        const adminIds = getAdmins();
        if (!adminIds.length) {
            return reply("⚠️ Hiện tại hệ thống chưa cấu hình danh sách ADMIN BOT! Hãy thêm UID vào bot/config.json.");
        }

        const senderName = await getUserName(event.senderID);
        const timeStr = formatDateTime(new Date());
        let threadName = "Tin nhắn riêng";
        if (event.isGroup) {
            const info = await api.getThreadInfo(event.threadID).catch(() => null);
            threadName = info?.threadName || info?.name || event.threadID;
        }

        const adminMsg =
            `🚨 YÊU CẦU HỖ TRỢ MỚI\n` +
            `━━━━━━━━━━━━━━\n` +
            `👤 Người gửi: ${senderName} (${event.senderID})\n` +
            `💬 Cuộc trò chuyện: ${threadName} (${event.threadID})\n` +
            `⏰ Thời gian: ${timeStr}\n` +
            `📝 Nội dung:\n${content}`;

        let successCount = 0;
        for (const adminID of adminIds) {
            try {
                await api.sendMessage(adminMsg, adminID);
                successCount++;
            } catch {}
        }

        if (successCount > 0) {
            return reply(`✅ Yêu cầu hỗ trợ của bạn đã được gửi đến Chủ Bot (${successCount} Admin đã nhận)! Vui lòng chờ phản hồi nhé. 💖`);
        }
        return reply("⚠️ Không thể gửi tin nhắn riêng cho Chủ Bot lúc này. Vui lòng liên hệ Admin trực tiếp!");
    }
};
