const { getMoney, addMoney, parseBet, formatMoney } = require("../../utils/economy");

const SYMBOLS = ["🍒", "🍋", "🍇", "🍉", "🔔", "💎", "7️⃣"];

module.exports = {
    name: "slot",
    description: "Quay máy xèng (slot machine) đổi thưởng xu",
    category: "Trò chơi",
    aliases: ["quay", "slots"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply } = ctx;
        const balance = getMoney(event.senderID);
        const bet = parseBet(args[0] || "100", balance);
        if (!bet || bet > balance) return reply(`❌ Tiền cược không hợp lệ! Số dư: ${formatMoney(balance)}`);

        const roll = [0, 1, 2].map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
        let mult = -1;
        let label = "😢 Trượt rồi, thử lại nhé!";
        if (roll[0] === roll[1] && roll[1] === roll[2]) {
            mult = roll[0] === "7️⃣" ? 9 : 5;
            label = `🎉 JACKPOT x${mult}!`;
        } else if (roll[0] === roll[1] || roll[1] === roll[2] || roll[0] === roll[2]) {
            mult = 1;
            label = "✨ Trúng đôi x2!";
        }
        const delta = bet * mult;
        const newBal = addMoney(event.senderID, delta);

        return reply(
            `🎰 SLOT MACHINE\n` +
            `━━━━━━━━━━━━━━\n` +
            `  [ ${roll.join(" | ")} ]\n\n` +
            `• ${label}\n` +
            `• Biến động: ${delta >= 0 ? "+" : ""}${formatMoney(delta)}\n` +
            `• Ví: ${formatMoney(newBal)}`
        );
    }
};
