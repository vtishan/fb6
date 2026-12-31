const { extractTargetUserID } = require("../../utils/format");
const { isDeveloper } = require("../../utils/permissions");

module.exports = {
    name: "setqtv",
    description: "Cấp hoặc gỡ quyền Quản trị viên nhóm cho thành viên",
    category: "Quản trị",
    aliases: ["qtv", "addqtv", "rmqtv"],
    cooldown: 5,
    permissions: 1,

    async execute(ctx) {
        const { api, event, args, botID, reply, getUserName, prefix, cmdName } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        const threadID = String(event.threadID);
        const sub = args[0]?.toLowerCase();
        const isRemove = cmdName === "rmqtv" || sub === "off" || sub === "remove" || sub === "rm" || sub === "xoa";
        const targetArgs = (sub === "on" || sub === "off" || sub === "add" || sub === "remove" || sub === "rm" || sub === "xoa")
            ? args.slice(1)
            : args;
        const targetID = extractTargetUserID(event, targetArgs);
        if (!targetID) return reply(`⚠️ Cú pháp: ${prefix}setqtv [on|off] <@tag|UID|reply>`);
        if (String(targetID) === String(botID)) return reply("😤 Tự chỉnh QTV cho bot chi vậy ba!");
        if (isRemove && isDeveloper(targetID)) return reply("👑 To gan! Đòi gỡ QTV của VUA à?!");

        try {
            await api.changeAdminStatus(threadID, String(targetID), !isRemove);
            const name = await getUserName(targetID);
            return reply(isRemove
                ? `⬇️ Đã gỡ quyền QTV của ${name}!`
                : `⬆️ Đã cấp quyền QTV cho ${name}!`);
        } catch (err) {
            return reply(`❌ Không thể đổi quyền QTV: ${err.message}\n(Kiểm tra bot đã là QTV chưa nhé!)`);
        }
    }
};
