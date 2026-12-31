const { getMoney, claimDaily, formatMoney } = require("../../utils/economy");
const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "money",
    description: "Xem số dư xu hoặc nhận thưởng điểm danh hàng ngày",
    category: "Trò chơi",
    aliases: ["xu", "coin", "daily", "diemdanh"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName, cmdName, prefix } = ctx;
        const sub = args[0]?.toLowerCase();

        if (cmdName === "daily" || cmdName === "diemdanh" || sub === "daily" || sub === "diemdanh") {
            const res = claimDaily(event.senderID, 500);
            if (!res.ok) {
                const h = Math.floor(res.remainMs / 3600000);
                const m = Math.floor((res.remainMs % 3600000) / 60000);
                return reply(`⏳ Bạn đã điểm danh rồi! Quay lại sau ${h}h ${m}p nha.\n💰 Số dư hiện tại: ${formatMoney(res.money)}`);
            }
            return reply(`🎁 Điểm danh thành công! +${formatMoney(res.reward)}\n💰 Số dư hiện tại: ${formatMoney(res.money)}`);
        }

        const targetID = extractTargetUserID(event, args) || String(event.senderID);
        const name = await getUserName(targetID);
        return reply(
            `💰 VÍ XU: ${name}\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Số dư: ${formatMoney(getMoney(targetID))}\n` +
            `💡 Gõ ${prefix}daily để nhận +500$ mỗi ngày!`
        );
    }
};
