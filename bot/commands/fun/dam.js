const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "dam",
    description: "Đấm vui một người trong nhóm",
    category: "Tương tác",
    aliases: ["đấm", "punch"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("👊 Tag hoặc reply đứa cần ăn đấm đi bạn!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const lines = [
            `👊 RẦM! ${a} tung cú đấm vào mặt ${b}, bay mất 2 cái răng!`,
            `🥊 ${a} đấm ${b} một phát nhớ đời luôn!`,
            `💥 ${a} gồng cơ bắp đấm ${b} văng ra tận ngoài vũ trụ!`
        ];
        return reply(lines[Math.floor(Math.random() * lines.length)]);
    }
};
