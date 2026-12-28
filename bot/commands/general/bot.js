const { getBeAnhConfig, setBeAnhConfig, getPrefix } = require("../../utils/settings");
const { checkPermission } = require("../../utils/permissions");
const { generateBotReply } = require("../../utils/beAnhAI");

module.exports = {
    name: "bot",
    description: "Trò chuyện với Bot AI (Groq) hoặc cấu hình bật/tắt tự động phản hồi",
    category: "Tiện ích",
    aliases: ["ai", "chat"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { api, event, args, reply, getUserName } = ctx;
        const prefix = getPrefix(event.threadID);
        const action = args[0]?.toLowerCase();

        if (!action || action === "status") {
            const isEnabled = getBeAnhConfig(event.threadID);
            return reply(
                `🤖 THÔNG TIN BOT TRỢ LÝ AI\n` +
                `━━━━━━━━━━━━━━\n` +
                `⚙️ Trạng thái: ${isEnabled ? "🟢 Đang BẬT" : "🔴 Đang TẮT"}\n\n` +
                `💬 Cách trò chuyện:\n` +
                `• Gọi tên: "bot ơi", "alo bot", "chào bot"...\n` +
                `• Tìm nhạc nhanh: "bot mở nhạc <tên bài>"\n` +
                `• Reply tin nhắn của Bot\n` +
                `• Gõ lệnh: ${prefix}bot <tin nhắn>\n\n` +
                `🛠️ QTV nhóm:\n` +
                `• ${prefix}bot on / ${prefix}bot off`
            );
        }

        if (action === "on" || action === "bat") {
            const allowed = await checkPermission(api, event.threadID, event.senderID, 1);
            if (!allowed) return reply("⛔ Bạn cần là QTV nhóm hoặc Admin Bot để bật Bot AI!");
            setBeAnhConfig(event.threadID, true);
            return reply("✅ Đã BẬT Bot AI! Cứ nhắn có từ \"bot\" hoặc reply tin nhắn của bot là bot trả lời nhé! 🤖✨");
        }

        if (action === "off" || action === "tat") {
            const allowed = await checkPermission(api, event.threadID, event.senderID, 1);
            if (!allowed) return reply("⛔ Bạn cần là QTV nhóm hoặc Admin Bot để tắt Bot AI!");
            setBeAnhConfig(event.threadID, false);
            return reply("🛑 Đã TẮT Bot AI! Bot sẽ không tự động trả lời khi gọi tên nữa.");
        }

        const prompt = args.join(" ").trim();
        api.sendTypingIndicator?.(event.threadID, { isGroup: Boolean(event.isGroup), isTyping: true }).catch(() => {});
        const userName = await getUserName(event.senderID);
        const replyText = await generateBotReply(prompt, event.threadID, userName);
        return reply(replyText);
    }
};
