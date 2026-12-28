const { setTroll, removeTroll, listTrolls, clearTrolls } = require("../../utils/trollManager");
const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "troll",
    description: "Tự động thả icon cảm xúc mỗi khi thành viên được chỉ định nhắn tin",
    category: "Tiện ích",
    aliases: ["trollicon", "autofake", "thaicon"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName, botID, prefix } = ctx;
        const threadID = event.threadID;

        if (!args.length) {
            return reply(
                `🎭 CÁCH DÙNG LỆNH TROLL ICON\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Bật troll: ${prefix}troll <icon> (reply tin nhắn hoặc nhập UID)\n` +
                `• Tắt troll: ${prefix}troll off (reply tin nhắn hoặc nhập UID)\n` +
                `• Xem danh sách: ${prefix}troll list\n` +
                `• Xóa tất cả: ${prefix}troll clear`
            );
        }

        const action = args[0].toLowerCase();

        if (action === "list" || action === "danhsach") {
            const trolls = listTrolls(threadID);
            const ids = Object.keys(trolls);
            if (!ids.length) return reply("🍃 Hiện tại không có thành viên nào đang bị troll icon trong nhóm này!");
            const lines = [];
            for (let i = 0; i < ids.length; i++) {
                const name = await getUserName(ids[i]);
                lines.push(`${i + 1}. ${name} (${ids[i]}) ➔ ${trolls[ids[i]]}`);
            }
            return reply(`📋 DANH SÁCH TROLL ICON (${ids.length})\n━━━━━━━━━━━━━━\n${lines.join("\n")}\n\n💡 Gõ ${prefix}troll off <uid> để gỡ.`);
        }

        if (action === "clear" || action === "reset") {
            clearTrolls(threadID);
            return reply("🧹 Đã xóa sạch toàn bộ danh sách troll trong cuộc trò chuyện này!");
        }

        if (action === "off" || action === "stop" || action === "xoa" || action === "remove") {
            const targetID = extractTargetUserID(event, args.slice(1));
            if (!targetID) return reply(`⚠️ Vui lòng reply tin nhắn hoặc nhập UID cần gỡ troll! Ví dụ: ${prefix}troll off <uid>`);
            const ok = removeTroll(threadID, targetID);
            if (!ok) return reply(`⚠️ UID ${targetID} hiện không có trong danh sách troll!`);
            const name = await getUserName(targetID);
            return reply(`✅ Đã gỡ bỏ troll icon cho ${name} (${targetID}) thành công!`);
        }

        // Bật troll: !troll <icon> [@user/uid/reply] hoặc !troll <uid> <icon>
        const targetID = extractTargetUserID(event, args);
        if (!targetID) {
            return reply(`⚠️ Vui lòng reply tin nhắn người cần troll hoặc nhập UID!\nVí dụ: ${prefix}troll 🤡 1000123456789`);
        }
        if (String(targetID) === String(botID)) {
            return reply("😤 Hổng được troll bot nha, bot dỗi đó!");
        }

        const emoji = args.find((a) => !a.includes(targetID) && !a.startsWith("@") && !/^\d{5,20}$/.test(a));
        if (!emoji) {
            return reply(`⚠️ Thiếu icon! Ví dụ: ${prefix}troll 🥀 (kèm reply hoặc UID)`);
        }

        setTroll(threadID, targetID, emoji);
        const targetName = await getUserName(targetID);
        return reply(
            `🎭 ĐÃ KÍCH HOẠT TROLL ICON!\n` +
            `Từ giờ mỗi lần ${targetName} nhắn tin, bot sẽ tự động thả icon ${emoji}!\n` +
            `💡 Dùng ${prefix}troll off ${targetID} để hủy.`
        );
    }
};
