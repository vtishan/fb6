const { getMoney, addMoney, parseBet, formatMoney } = require("../../utils/economy");

module.exports = {
    name: "chanle",
    description: "Đoán Chẵn / Lẻ (tung 3 xúc xắc)",
    category: "Trò chơi",
    aliases: ["cl", "taixiu", "tx"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, prefix, cmdName } = ctx;
        const isTX = cmdName === "taixiu" || cmdName === "tx";
        const raw = args[0]?.toLowerCase();
        const valid = isTX
            ? { tai: "tai", tài: "tai", t: "tai", xiu: "xiu", xỉu: "xiu", x: "xiu" }
            : { chan: "chan", chẵn: "chan", c: "chan", le: "le", lẻ: "le", l: "le" };
        const pick = valid[raw];
        if (!pick) {
            return reply(isTX
                ? `⚠️ Cú pháp: ${prefix}tx <tai|xiu> <tiền cược>`
                : `⚠️ Cú pháp: ${prefix}chanle <chan|le> <tiền cược>`);
        }

        const balance = getMoney(event.senderID);
        const bet = parseBet(args[1] || "100", balance);
        if (!bet || bet > balance) return reply(`❌ Tiền cược không hợp lệ! Số dư: ${formatMoney(balance)}`);

        const dice = [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 6));
        const sum = dice.reduce((a, b) => a + b, 0);
        const outcome = isTX ? (sum >= 11 ? "tai" : "xiu") : (sum % 2 === 0 ? "chan" : "le");
        const outcomeLabel = isTX ? (outcome === "tai" ? "TÀI" : "XỈU") : (outcome === "chan" ? "CHẴN" : "LẺ");
        const win = pick === outcome;
        const delta = win ? bet : -bet;
        const newBal = addMoney(event.senderID, delta);

        return reply(
            `🎲 ${isTX ? "TÀI XỈU" : "CHẴN LẺ"}\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Xúc xắc: ${dice.join(" + ")} = ${sum} → ${outcomeLabel}\n` +
            `• ${win ? `🎉 THẮNG +${formatMoney(delta)}` : `😢 THUA ${formatMoney(delta)}`}\n` +
            `• Ví hiện tại: ${formatMoney(newBal)}`
        );
    }
};
