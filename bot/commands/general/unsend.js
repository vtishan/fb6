module.exports = {
    name: "unsend",
    description: "Gỡ / thu hồi tin nhắn của Bot khi reply hoặc tin nhắn gần nhất của Bot",
    category: "Tiện ích",
    aliases: ["gỡ", "go", "uns", "thuhoi", "xoa"],
    cooldown: 1,
    permissions: 0,

    async execute(ctx) {
        const { api, event, bot, botID, reply } = ctx;
        const threadID = event.threadID;
        const opts = {
            threadID,
            isGroup: Boolean(event.isGroup),
            isE2EE: Boolean(event.isE2EE)
        };

        // Trường hợp 1: Reply tin nhắn của bot để gỡ
        const replyMsgID = event.messageReply?.messageID;
        const replySender = event.messageReply?.senderID;
        if (replyMsgID && (!replySender || String(replySender) === String(botID))) {
            try {
                await api.unsendMessage(replyMsgID, opts);
                bot.forgetBotMessage(threadID, replyMsgID);
                return;
            } catch (err) {
                return reply(`❌ Không thể thu hồi tin nhắn: ${err.message}`);
            }
        }

        // Trường hợp 2: Gỡ tin nhắn bot gửi gần nhất trong thread
        const recent = bot.getRecentBotMessages(threadID, 1);
        if (!recent.length) {
            return reply("❌ Không tìm thấy tin nhắn gần đây của bot để gỡ! (Hãy reply trực tiếp tin nhắn bot muốn gỡ)");
        }

        try {
            await api.unsendMessage(recent[0], opts);
            bot.forgetBotMessage(threadID, recent[0]);
        } catch (err) {
            return reply(`❌ Không thể thu hồi tin nhắn: ${err.message}`);
        }
    }
};
