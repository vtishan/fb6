const { addBan, removeBan, listBans } = require("../../utils/settings");
const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "ban",
    description: "Cấm thành viên khỏi nhóm (mời ra + tự động đá nếu vào lại)",
    category: "Quản trị",
    aliases: ["cam", "unban"],
    cooldown: 5,
    permissions: 1, // QTV nhóm

    async execute(ctx) {
        const { api, event, args, reply, getUserName, botID, cmdName, prefix } = ctx;
        if (!event.isGroup) {
            return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        }

        const sub = args[0]?.toLowerCase();

        // Xem danh sách ban
        if (sub === "list") {
            const bans = listBans(event.threadID);
            const ids = Object.keys(bans);
            if (!ids.length) return reply("🍃 Nhóm này hiện chưa cấm thành viên nào!");
            const lines = [];
            for (let i = 0; i < ids.length; i++) {
                const name = await getUserName(ids[i]);
                lines.push(`${i + 1}. ${name} (${ids[i]}) — Lý do: ${bans[ids[i]].reason}`);
            }
            return reply(`🔨 DANH SÁCH ĐANG BỊ CẤM (${ids.length})\n━━━━━━━━━━━━━━\n${lines.join("\n")}\n\n💡 Gõ ${prefix}ban off <uid> để gỡ cấm.`);
        }

        // Gỡ ban: !unban <uid/reply> hoặc !ban off <uid/reply>
        if (cmdName === "unban" || sub === "off" || sub === "unban" || sub === "remove") {
            const targetArgs = cmdName === "unban" ? args : args.slice(1);
            const targetID = extractTargetUserID(event, targetArgs);
            if (!targetID) return reply(`⚠️ Vui lòng reply hoặc nhập UID cần gỡ cấm! Ví dụ: ${prefix}ban off <uid>`);
            const ok = removeBan(event.threadID, targetID);
            if (!ok) return reply(`⚠️ UID ${targetID} không có trong danh sách cấm của nhóm!`);
            const name = await getUserName(targetID);
            return reply(`✅ Đã gỡ cấm cho ${name} (${targetID})!`);
        }

        // Cấm thành viên
        const targetID = extractTargetUserID(event, args);
        if (!targetID) {
            return reply(`⚠️ Vui lòng reply tin nhắn, tag @người dùng hoặc nhập UID cần ban!\nVí dụ: ${prefix}ban @User Vi phạm nội quy`);
        }
        if (String(targetID) === String(botID)) {
            return reply("😤 Bot không thể tự cấm chính mình đâu!");
        }

        // Lấy lý do (bỏ phần UID nếu có ở đầu)
        const reasonParts = args.filter((a) => !a.includes(targetID) && !a.startsWith("@"));
        const reason = reasonParts.join(" ").trim() || "Không có lý do";

        addBan(event.threadID, targetID, reason, event.senderID);
        const targetName = await getUserName(targetID);

        try {
            await api.removeUserFromGroup(targetID, event.threadID);
            return reply(
                `🔨 ĐÃ CẤM THÀNH VIÊN\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Thành viên: ${targetName} (${targetID})\n` +
                `• Lý do: ${reason}\n` +
                `• Đã mời khỏi nhóm và lưu vào danh sách tự động chặn khi vào lại.`
            );
        } catch (err) {
            return reply(
                `⚠️ Đã lưu ${targetName} (${targetID}) vào danh sách cấm (Lý do: ${reason}),\n` +
                `nhưng chưa thể mời khỏi nhóm ngay: ${err.message}`
            );
        }
    }
};
