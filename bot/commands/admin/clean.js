module.exports = {
    name: "clean",
    description: "Thu hồi hàng loạt tin nhắn gần đây của Bot trong nhóm (tối đa 20)",
    category: "Quản trị",
    aliases: ["purge", "clear"],
    cooldown: 3,
    permissions: 1, // QTV nhóm

    async execute(ctx) {
        const { api, event, args, bot, reply } = ctx;
        const count = Math.min(20, Math.max(1, parseInt(args[0], 10) || 10));
        const sentList = bot.getRecentBotMessages(event.threadID, count);

        if (!sentList.length) {
            return reply("🤡 Có tin nhắn nào của tao đâu mà đòi dọn? Sạch bong như ví cuối tháng rồi!");
        }

        let removed = 0;
        for (const messageID of sentList) {
            try {
                await api.unsendMessage(messageID, {
                    threadID: event.threadID,
                    isGroup: Boolean(event.isGroup),
                    isE2EE: Boolean(event.isE2EE)
                });
                bot.forgetBotMessage(event.threadID, messageID);
                removed++;
            } catch {}
        }

        const note = await reply(`🧹 Đã phi tang ${removed} tin nhắn của Bot thành công! Không ai thấy gì hết nha 😎`);
        if (note?.messageID) {
            setTimeout(() => {
                api.unsendMessage(note.messageID, {
                    threadID: event.threadID,
                    isGroup: Boolean(event.isGroup),
                    isE2EE: Boolean(event.isE2EE)
                }).catch(() => {});
            }, 4000);
        }
    }
};
