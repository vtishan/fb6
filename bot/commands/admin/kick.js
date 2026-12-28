const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "kick",
    description: "Đá thành viên ra khỏi nhóm Messenger",
    category: "Quản trị",
    aliases: [],
    cooldown: 5,
    permissions: 1, // QTV nhóm

    async execute(ctx) {
        const { api, event, args, reply, getUserName, botID, prefix } = ctx;
        if (!event.isGroup) {
            return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        }

        const targetID = extractTargetUserID(event, args);
        if (!targetID) {
            return reply(`⚠️ Vui lòng reply tin nhắn, tag @người dùng hoặc nhập UID cần kick!\nVí dụ: ${prefix}kick @User Gây rối`);
        }

        if (String(targetID) === String(botID)) {
            return reply("😤 Bot không thể tự đá chính mình đâu!");
        }

        const reasonParts = args.filter((a) => !a.includes(targetID) && !a.startsWith("@"));
        const reason = reasonParts.join(" ").trim() || "Không có lý do";
        const targetName = await getUserName(targetID);

        try {
            await api.removeUserFromGroup(targetID, event.threadID);
            return reply(
                `👢 ĐÃ ĐÁ THÀNH VIÊN\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Thành viên: ${targetName} (${targetID})\n` +
                `• Lý do: ${reason}`
            );
        } catch (err) {
            return reply(`❌ Không thể đá ${targetName}: ${err.message}\n(Kiểm tra lại xem Bot đã là QTV nhóm chưa nhé!)`);
        }
    }
};
