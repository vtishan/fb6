const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "hon",
    description: "Hôn một người trong nhóm",
    category: "Tương tác",
    aliases: ["hôn", "kiss"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("💋 Tag hoặc reply người bạn muốn hôn đi nè!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const lines = [
            `💋 ${a} vừa thơm chụt vào má ${b}! Mặt đỏ như gấc rồi kìa!`,
            `😘 ${a} gửi cho ${b} một nụ hôn nồng cháy muốn bốc hỏa!`,
            `💞 ${a} lén hôn ${b} xong chạy mất dép!`
        ];
        return reply(lines[Math.floor(Math.random() * lines.length)]);
    }
};
