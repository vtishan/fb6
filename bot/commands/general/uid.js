const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "uid",
    description: "Lấy UID Facebook của bạn hoặc người được tag/reply",
    category: "Tiện ích",
    aliases: ["id", "getuid"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args) || String(event.senderID);
        const name = await getUserName(targetID);
        return reply(`🆔 ${name}\n• UID: ${targetID}`);
    }
};
