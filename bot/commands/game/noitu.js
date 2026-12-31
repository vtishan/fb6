const { addMoney, formatMoney } = require("../../utils/economy");

const START_WORDS = [
    "con mèo", "hoa hồng", "bầu trời", "cà phê", "mùa thu", "ánh nắng",
    "giấc mơ", "hạnh phúc", "biển xanh", "ngọn gió", "tình bạn", "trường học"
];

module.exports = {
    name: "noitu",
    description: "Chơi Nối Từ tiếng Việt cùng Bot",
    category: "Trò chơi",
    aliases: ["nt"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, bot, reply } = ctx;
        const start = args.join(" ").trim().toLowerCase() || START_WORDS[Math.floor(Math.random() * START_WORDS.length)];
        const parts = start.split(/\s+/);
        const lastWord = parts[parts.length - 1];

        const msg = await reply(
            `🔤 NỐI TỪ TIẾNG VIỆT\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Từ bắt đầu: "${start}"\n` +
            `• Từ cần nối tiếp bắt đầu bằng: "${lastWord}"\n\n` +
            `👉 Reply 2 từ tiếng Việt để nối (VD: "${lastWord} ..."), gõ "dừng" để kết thúc!`
        );
        if (msg?.messageID) {
            bot.registerReply(msg.messageID, {
                commandName: "noitu",
                threadID: String(event.threadID),
                authorID: String(event.senderID),
                ttlMs: 120000,
                lastWord,
                used: [start],
                streak: 0
            });
        }
    },

    async handleReply(ctx, record) {
        const { event, bot, reply } = ctx;
        const text = String(event.body || "").trim().toLowerCase();
        if (!text) return;
        if (text === "dừng" || text === "dung" || text === "stop") {
            bot.clearReply(record);
            return reply(`🏁 Kết thúc lượt nối từ! Chuỗi của bạn: ${record.streak} lượt.`);
        }
        const parts = text.split(/\s+/);
        if (parts.length !== 2) return;
        if (parts[0] !== record.lastWord) {
            return reply(`❌ Từ phải bắt đầu bằng "${record.lastWord}"!`);
        }
        if (record.used.includes(text)) {
            return reply(`⚠️ Từ "${text}" đã dùng rồi, chọn từ khác đi!`);
        }

        bot.clearReply(record);
        const nextStreak = record.streak + 1;
        const reward = 50;
        const bal = addMoney(event.senderID, reward);
        const nextLast = parts[1];
        const msg = await reply(
            `✅ Chuẩn! (+${reward}$ | Ví: ${formatMoney(bal)} | Chuỗi: ${nextStreak})\n` +
            `👉 Nối tiếp bằng từ bắt đầu bởi: "${nextLast}"`
        );
        if (msg?.messageID) {
            bot.registerReply(msg.messageID, {
                ...record,
                lastWord: nextLast,
                used: [...record.used, text],
                streak: nextStreak,
                ttlMs: 120000
            });
        }
    }
};
