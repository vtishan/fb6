const { getMoney, addMoney, parseBet, formatMoney } = require("../../utils/economy");

const ITEMS = [
    { key: "bau", name: "Bầu", icon: "🍐" },
    { key: "cua", name: "Cua", icon: "🦀" },
    { key: "tom", name: "Tôm", icon: "🦐" },
    { key: "ca", name: "Cá", icon: "🐟" },
    { key: "ga", name: "Gà", icon: "🐓" },
    { key: "nai", name: "Nai", icon: "🦌" }
];
const ALIAS = { bầu: "bau", bau: "bau", cua: "cua", tôm: "tom", tom: "tom", cá: "ca", ca: "ca", gà: "ga", ga: "ga", nai: "nai" };

module.exports = {
    name: "baucua",
    description: "Chơi Bầu Cua Tôm Cá với Bot",
    category: "Trò chơi",
    aliases: ["bc"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, prefix } = ctx;
        const pickKey = ALIAS[args[0]?.toLowerCase()];
        if (!pickKey) return reply(`⚠️ Cú pháp: ${prefix}baucua <bau|cua|tom|ca|ga|nai> <tiền cược>`);

        const balance = getMoney(event.senderID);
        const bet = parseBet(args[1] || "100", balance);
        if (!bet || bet > balance) return reply(`❌ Tiền cược không hợp lệ! Số dư: ${formatMoney(balance)}`);

        const rolled = [0, 1, 2].map(() => ITEMS[Math.floor(Math.random() * ITEMS.length)]);
        const hits = rolled.filter((i) => i.key === pickKey).length;
        const delta = hits > 0 ? bet * hits : -bet;
        const newBal = addMoney(event.senderID, delta);
        const picked = ITEMS.find((i) => i.key === pickKey);

        return reply(
            `🎲 BẦU CUA TÔM CÁ\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Kết quả: ${rolled.map((i) => `${i.icon} ${i.name}`).join(" | ")}\n` +
            `• Bạn chọn: ${picked.icon} ${picked.name} (${hits} nháy)\n` +
            `• ${hits > 0 ? `🎉 THẮNG +${formatMoney(delta)}` : `😢 THUA ${formatMoney(delta)}`}\n` +
            `• Ví hiện tại: ${formatMoney(newBal)}`
        );
    }
};
