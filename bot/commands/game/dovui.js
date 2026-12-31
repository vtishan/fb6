const { addMoney, formatMoney } = require("../../utils/economy");

const QUESTIONS = [
    { q: "Con gì càng to càng nhỏ?", a: ["con cua"] },
    { q: "Cái gì đi thì nằm, đứng cũng nằm, nhưng nằm lại đứng?", a: ["ban chan", "bàn chân"] },
    { q: "Con gì đập thì sống, không đập thì chết?", a: ["con tim", "tim"] },
    { q: "Tháng nào ngắn nhất trong năm?", a: ["thang 2", "tháng 2", "thang hai", "tháng hai"] },
    { q: "Cái gì có răng mà không có miệng?", a: ["cai luoc", "cái lược", "luoc", "lược"] },
    { q: "Cái gì càng rửa càng bẩn?", a: ["nuoc", "nước"] },
    { q: "Bỏ ngoài nướng trong, ăn ngoài bỏ trong là gì?", a: ["bap", "bắp", "ngo", "ngô"] },
    { q: "Càng kéo càng ngắn là cái gì?", a: ["dieu thuoc", "điếu thuốc"] }
];

module.exports = {
    name: "dovui",
    description: "Chơi Đố Vui trả lời nhận xu thưởng",
    category: "Trò chơi",
    aliases: ["dv", "quiz"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, bot, reply } = ctx;
        const item = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
        const msg = await reply(
            `❓ ĐỐ VUI CÓ THƯỞNG (+200$)\n` +
            `━━━━━━━━━━━━━━\n` +
            `${item.q}\n\n` +
            `👉 Reply tin nhắn này để trả lời (60s)!`
        );
        if (msg?.messageID) {
            bot.registerReply(msg.messageID, {
                commandName: "dovui",
                threadID: String(event.threadID),
                authorID: String(event.senderID),
                ttlMs: 60000,
                answers: item.a
            });
        }
    },

    async handleReply(ctx, record) {
        const { event, bot, reply } = ctx;
        const guess = String(event.body || "").trim().toLowerCase();
        if (!guess) return;
        bot.clearReply(record);
        const ok = record.answers.some((ans) => guess.includes(ans));
        if (ok) {
            const bal = addMoney(event.senderID, 200);
            return reply(`🎉 Chuẩn cơm mẹ nấu rồi! +200$ (Ví: ${formatMoney(bal)})`);
        }
        return reply(`❌ Sai rồi nè! Đáp án là: "${record.answers[0]}"`);
    }
};
