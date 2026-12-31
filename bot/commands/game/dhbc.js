const { addMoney, formatMoney } = require("../../utils/economy");

const PUZZLES = [
    { emojis: "🔥 🧊", answer: "nóng lạnh", hint: "Cảm giác thời tiết / bình nước" },
    { emojis: "🐝 🍯", answer: "mật ong", hint: "Vị ngọt tự nhiên" },
    { emojis: "☀️ 🌻", answer: "hướng dương", hint: "Loài hoa luôn quay về mặt trời" },
    { emojis: "🐟 🌊", answer: "cá biển", hint: "Hải sản" },
    { emojis: "🍵 🥛", answer: "trà sữa", hint: "Món khoái khẩu giới trẻ" },
    { emojis: "🌧️ 🌈", answer: "cầu vồng", hint: "Xuất hiện sau cơn mưa" },
    { emojis: "🎂 🎉", answer: "sinh nhật", hint: "Ngày đặc biệt mỗi năm" },
    { emojis: "🐔 🥚", answer: "trứng gà", hint: "Món ăn quen thuộc" }
];

module.exports = {
    name: "dhbc",
    description: "Đuổi Hình Bắt Chữ bằng emoji nhận xu",
    category: "Trò chơi",
    aliases: ["duoihinh", "emoji"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, bot, reply } = ctx;
        const pick = PUZZLES[Math.floor(Math.random() * PUZZLES.length)];
        const msg = await reply(
            `🎭 ĐUỔI HÌNH BẮT CHỮ (+200$)\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Hình: ${pick.emojis}\n` +
            `• Gợi ý: ${pick.hint}\n\n` +
            `👉 Reply tin nhắn này để đoán (60s)!`
        );
        if (msg?.messageID) {
            bot.registerReply(msg.messageID, {
                commandName: "dhbc",
                threadID: String(event.threadID),
                authorID: String(event.senderID),
                ttlMs: 60000,
                answer: pick.answer
            });
        }
    },

    async handleReply(ctx, record) {
        const { event, bot, reply } = ctx;
        const norm = (s) => String(s || "").trim().toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
        const guess = norm(event.body);
        if (!guess) return;
        bot.clearReply(record);
        if (guess === norm(record.answer)) {
            const bal = addMoney(event.senderID, 200);
            return reply(`🎉 Đỉnh cao! Đáp án là "${record.answer}". +200$ (Ví: ${formatMoney(bal)})`);
        }
        return reply(`❌ Trật lất rồi! Đáp án đúng là: "${record.answer}"`);
    }
};
