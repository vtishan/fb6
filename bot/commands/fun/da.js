const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "da",
    description: "Đá vui một người trong nhóm",
    category: "Tương tác",
    aliases: ["đá", "kickfun"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("🦶 Tag hoặc reply đứa nào muốn đá đít nó đi!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const lines = [
            `🦶 ${a} sút ${b} bay thẳng lên sao Hỏa!`,
            `💨 ${a} tung cước vào mông ${b}, trượt dài 10 mét!`,
            `🤣 ${a} đá đít ${b} một phát cho tỉnh táo!`
        ];
        return reply(lines[Math.floor(Math.random() * lines.length)]);
    }
};
