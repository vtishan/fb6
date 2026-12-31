const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "tat",
    description: "Tát vui một người trong nhóm",
    category: "Tương tác",
    aliases: ["tát", "slap"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("✋ Tag hoặc reply đứa nào cần ăn tát đi!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const lines = [
            `✋ BỐP! ${a} vả ${b} tỉnh ngủ luôn!`,
            `💥 ${a} tặng ${b} một cú tát trời giáng cho bớt ảo tưởng!`,
            `🤣 ${a} tát nhẹ ${b} cái mà xoay vòng 360 độ!`
        ];
        return reply(lines[Math.floor(Math.random() * lines.length)]);
    }
};
