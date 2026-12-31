const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "om",
    description: "Ôm một người trong nhóm",
    category: "Tương tác",
    aliases: ["ôm", "hug"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("🤗 Muốn ôm ai thì tag hoặc reply người đó đi bạn ơi!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const lines = [
            `🤗 ${a} vừa ôm chầm lấy ${b} ấm áp muốn xỉu!`,
            `💞 ${a} siết chặt ${b} vào lòng: "Đừng đi đâu hết nha!"`,
            `🫂 ${a} tặng ${b} một cái ôm sạc pin 100% tình cảm!`
        ];
        return reply(lines[Math.floor(Math.random() * lines.length)]);
    }
};
