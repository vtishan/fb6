const { addMoney, formatMoney } = require("../../utils/economy");

const WORDS = [
    { word: "dien thoai", hint: "Vật bạn đang cầm để nhắn tin đó" },
    { word: "tra sua", hint: "Đồ uống quốc dân có trân châu" },
    { word: "ban phim", hint: "Gõ lạch cạch cả ngày" },
    { word: "dong ho", hint: "Xem giờ mỗi sáng" },
    { word: "xe may", hint: "Phương tiện phổ biến nhất Việt Nam" },
    { word: "ca phe", hint: "Uống vào cho tỉnh ngủ" },
    { word: "may tinh", hint: "Dùng để code bot" }
];

function scramble(text) {
    const chars = text.replace(/\s+/g, "").split("");
    for (let i = chars.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join(" ").toUpperCase();
}

module.exports = {
    name: "doantu",
    description: "Giải mã từ tiếng Việt bị xáo trộn nhận xu",
    category: "Trò chơi",
    aliases: ["dt", "scramble"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, bot, reply } = ctx;
        const pick = WORDS[Math.floor(Math.random() * WORDS.length)];
        const msg = await reply(
            `🧩 ĐOÁN TỪ BỊ XÁO TRỘN (+150$)\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Chữ cái: ${scramble(pick.word)}\n` +
            `• Gợi ý: ${pick.hint}\n\n` +
            `👉 Reply tin nhắn này để đoán (60s)!`
        );
        if (msg?.messageID) {
            bot.registerReply(msg.messageID, {
                commandName: "doantu",
                threadID: String(event.threadID),
                authorID: String(event.senderID),
                ttlMs: 60000,
                answer: pick.word
            });
        }
    },

    async handleReply(ctx, record) {
        const { event, bot, reply } = ctx;
        const guess = String(event.body || "").trim().toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
        if (!guess) return;
        bot.clearReply(record);
        if (guess === record.answer) {
            const bal = addMoney(event.senderID, 150);
            return reply(`🎉 Chính xác! Đáp án là "${record.answer}". +150$ (Ví: ${formatMoney(bal)})`);
        }
        return reply(`❌ Sai mất tiêu! Đáp án đúng là: "${record.answer}"`);
    }
};
