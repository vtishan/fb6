const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "cauhon",
    description: "Cầu hôn một người trong nhóm",
    category: "Tương tác",
    aliases: ["cầuhôn", "marry"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("💍 Muốn cầu hôn ai thì tag hoặc reply người ta đi!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const chance = Math.floor(Math.random() * 101);
        const verdict = chance >= 50
            ? `🎉 ${b} đỏ mặt gật đầu đồng ý! Cả box chuẩn bị phong bì đi ăn cưới!`
            : `💔 ${b} bảo: "Mình chỉ làm bạn tốt thôi nha!" F trong chat...`;
        return reply(
            `💍 LỜI CẦU HÔN ĐỊNH MỆNH\n` +
            `━━━━━━━━━━━━━━\n` +
            `${a} quỳ gối tặng nhẫn kim cương cho ${b}!\n` +
            `• Tỉ lệ thành công: ${chance}%\n` +
            `${verdict}`
        );
    }
};
