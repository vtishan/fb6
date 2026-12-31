const { getMoney, addMoney, parseBet, formatMoney } = require("../../utils/economy");

const MAP = {
    keo: { name: "Kéo", icon: "✌️", beats: "bao" },
    kéo: { name: "Kéo", icon: "✌️", beats: "bao" },
    k: { name: "Kéo", icon: "✌️", beats: "bao" },
    bua: { name: "Búa", icon: "✊", beats: "keo" },
    búa: { name: "Búa", icon: "✊", beats: "keo" },
    b: { name: "Búa", icon: "✊", beats: "keo" },
    bao: { name: "Bao", icon: "✋", beats: "bua" },
    p: { name: "Bao", icon: "✋", beats: "bua" }
};
const KEYS = ["keo", "bua", "bao"];

module.exports = {
    name: "keobuabao",
    description: "Chơi Kéo Búa Bao đặt cược xu với Bot",
    category: "Trò chơi",
    aliases: ["kbb", "rps"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, prefix } = ctx;
        const choiceKey = args[0]?.toLowerCase();
        const userChoice = MAP[choiceKey];
        if (!userChoice) return reply(`⚠️ Cú pháp: ${prefix}kbb <keo|bua|bao> [tiền cược]`);

        const balance = getMoney(event.senderID);
        const bet = args[1] ? parseBet(args[1], balance) : 0;
        if (args[1] && (!bet || bet > balance)) {
            return reply(`❌ Tiền cược không hợp lệ! Số dư hiện tại: ${formatMoney(balance)}`);
        }

        const normUser = userChoice.icon === "✌️" ? "keo" : (userChoice.icon === "✊" ? "bua" : "bao");
        const botKey = KEYS[Math.floor(Math.random() * KEYS.length)];
        const botChoice = MAP[botKey];

        let resultText = "🤝 HÒA NHAU!";
        let delta = 0;
        if (userChoice.beats === botKey) {
            resultText = "🎉 BẠN THẮNG!";
            delta = bet;
        } else if (normUser !== botKey) {
            resultText = "😢 BẠN THUA!";
            delta = -bet;
        }

        const newBal = delta !== 0 ? addMoney(event.senderID, delta) : balance;
        return reply(
            `✂️ KÉO BÚA BAO\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Bạn: ${userChoice.icon} ${userChoice.name}\n` +
            `• Bot: ${botChoice.icon} ${botChoice.name}\n` +
            `• Kết quả: ${resultText}\n` +
            (bet > 0 ? `• Thay đổi: ${delta > 0 ? "+" : ""}${formatMoney(delta)} | Ví: ${formatMoney(newBal)}` : "")
        );
    }
};
