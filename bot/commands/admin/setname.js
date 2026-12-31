const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "setname",
    description: "Đổi biệt danh cho bản thân hoặc thành viên trong nhóm",
    category: "Quản trị",
    aliases: ["nickname", "bd"],
    cooldown: 3,
    permissions: 1,

    async execute(ctx) {
        const { api, event, args, reply, getUserName, prefix } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");

        let targetID = event.messageReply?.senderID ? String(event.messageReply.senderID) : null;
        let nickname = args.join(" ").trim();

        const mentioned = event.mentions && !Array.isArray(event.mentions) ? Object.keys(event.mentions) : [];
        if (mentioned.length) {
            targetID = String(mentioned[0]);
            const tagText = event.mentions[targetID] || "";
            nickname = nickname.replace(tagText, "").trim();
        } else if (!targetID && args[0] && /^\d{6,}$/.test(args[0])) {
            targetID = args[0];
            nickname = args.slice(1).join(" ").trim();
        }
        if (!targetID) targetID = String(event.senderID);

        try {
            await api.changeNickname(nickname, String(event.threadID), targetID);
            const name = await getUserName(targetID);
            return reply(
                nickname
                    ? `✅ Đã đổi biệt danh của ${name} thành: "${nickname}"`
                    : `✅ Đã xóa biệt danh của ${name}!`
            );
        } catch (err) {
            return reply(`❌ Không đổi được biệt danh: ${err.message}\n(Cú pháp: ${prefix}setname [@tag|UID|reply] <biệt danh>)`);
        }
    }
};
