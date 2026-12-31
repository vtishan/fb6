const { getMoney, addMoney, parseBet, formatMoney } = require("../../utils/economy");

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["♠", "♣", "♦", "♥"];

function draw() {
    const r = RANKS[Math.floor(Math.random() * RANKS.length)];
    const s = SUITS[Math.floor(Math.random() * SUITS.length)];
    return { r, s, label: `${r}${s}` };
}

function score(hand) {
    let total = 0;
    let aces = 0;
    for (const c of hand) {
        if (c.r === "A") { total += 11; aces++; }
        else if (["J", "Q", "K"].includes(c.r)) total += 10;
        else total += Number(c.r);
    }
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    return total;
}

module.exports = {
    name: "xidach",
    description: "Chơi Xì Dách (Blackjack) nhanh với Bot",
    category: "Trò chơi",
    aliases: ["xd", "blackjack"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, args, bot, reply } = ctx;
        const balance = getMoney(event.senderID);
        const bet = parseBet(args[0] || "100", balance);
        if (!bet || bet > balance) return reply(`❌ Tiền cược không hợp lệ! Số dư: ${formatMoney(balance)}`);

        const player = [draw(), draw()];
        const dealer = [draw(), draw()];
        const ps = score(player);

        if (ps === 21) {
            const win = Math.floor(bet * 1.5);
            const bal = addMoney(event.senderID, win);
            return reply(
                `🃏 XÌ DÁCH!\n• Bài bạn: ${player.map((c) => c.label).join(" ")} (${ps})\n• 🎉 XÌ BÀN! +${formatMoney(win)} | Ví: ${formatMoney(bal)}`
            );
        }

        const msg = await reply(
            `🃏 XÌ DÁCH (Cược: ${formatMoney(bet)})\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Bài bạn: ${player.map((c) => c.label).join(" ")} (${ps} điểm)\n` +
            `• Bài bot: ${dealer[0].label} [?]\n\n` +
            `👉 Reply "bốc" để rút thêm hoặc "dừng" để so bài (60s).`
        );
        if (msg?.messageID) {
            bot.registerReply(msg.messageID, {
                commandName: "xidach",
                threadID: String(event.threadID),
                authorID: String(event.senderID),
                ttlMs: 60000,
                bet,
                player,
                dealer
            });
        }
    },

    async handleReply(ctx, record) {
        const { event, bot, reply } = ctx;
        if (String(event.senderID) !== String(record.authorID)) return;
        const action = String(event.body || "").trim().toLowerCase();
        if (!["bốc", "boc", "hit", "rut", "rút", "dừng", "dung", "stand", "thôi", "thoi"].includes(action)) return;

        bot.clearReply(record);
        const { bet, player, dealer } = record;
        const isHit = ["bốc", "boc", "hit", "rut", "rút"].includes(action);

        if (isHit) {
            player.push(draw());
            const ps = score(player);
            if (ps > 21) {
                const bal = addMoney(event.senderID, -bet);
                return reply(
                    `🃏 XÌ DÁCH — QUẮC RỒI!\n• Bài bạn: ${player.map((c) => c.label).join(" ")} (${ps})\n• 😢 THUA -${formatMoney(bet)} | Ví: ${formatMoney(bal)}`
                );
            }
            if (player.length < 5) {
                const msg = await reply(
                    `🃏 XÌ DÁCH\n• Bài bạn: ${player.map((c) => c.label).join(" ")} (${ps} điểm)\n• Bài bot: ${dealer[0].label} [?]\n\n👉 Reply "bốc" hoặc "dừng" (60s).`
                );
                if (msg?.messageID) {
                    bot.registerReply(msg.messageID, { ...record, ttlMs: 60000 });
                }
                return;
            }
        }

        while (score(dealer) < 16 && dealer.length < 5) dealer.push(draw());
        const ps = score(player);
        const ds = score(dealer);

        let delta = 0;
        let result = "🤝 HÒA!";
        if (ds > 21 || ps > ds) { delta = bet; result = "🎉 BẠN THẮNG!"; }
        else if (ps < ds) { delta = -bet; result = "😢 BẠN THUA!"; }

        const bal = delta ? addMoney(event.senderID, delta) : getMoney(event.senderID);
        return reply(
            `🃏 KẾT QUẢ XÌ DÁCH\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Bài bạn: ${player.map((c) => c.label).join(" ")} (${ps})\n` +
            `• Bài bot: ${dealer.map((c) => c.label).join(" ")} (${ds})\n` +
            `• ${result} (${delta >= 0 ? "+" : ""}${formatMoney(delta)})\n` +
            `• Ví: ${formatMoney(bal)}`
        );
    }
};
