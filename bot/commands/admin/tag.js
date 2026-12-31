const { checkPermission, isDeveloper } = require("../../utils/permissions");

const INVISIBLE = "\u200E";

module.exports = {
    name: "tag",
    description: "Tag ẩn toàn bộ thành viên trong nhóm",
    category: "Quản trị",
    aliases: ["tagall", "all", "moi"],
    usage: [
        "{prefix}tag [nội dung] — Tag ẩn toàn bộ thành viên trong nhóm",
        "Ví dụ: {prefix}tag Vào họp gấp anh em ơi!"
    ],
    cooldown: 10,
    permissions: 1, // QTV nhóm / NDH / Admin Bot / 👑 VUA

    async execute(ctx) {
        const { api, event, args, botID, bot, reply } = ctx;
        if (!event.isGroup) {
            return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        }

        const threadID = String(event.threadID);
        const senderID = String(event.senderID);

        let info = null;
        try {
            info = await api.getThreadInfo(threadID, { forceRefresh: true });
        } catch {
            info = await api.getThreadInfo(threadID).catch(() => null);
        }

        if (!isDeveloper(senderID) && info && !(await checkPermission(api, threadID, senderID, 1, info))) {
            return reply("⛔ Có cái nịt quyền mà đòi tag cả box! Xin QTV đi cưng 🤡");
        }

        const rawMembers = Array.isArray(info?.participantIDs) && info.participantIDs.length
            ? info.participantIDs
            : (Array.isArray(event.participantIDs) ? event.participantIDs : []);

        const listUserID = Array.from(new Set(rawMembers.map(String)))
            .filter((id) => /^[1-9]\d*$/.test(id) && id !== String(botID) && id !== senderID);

        if (!listUserID.length) {
            return reply("🍃 Không tìm thấy thành viên nào khác để tag!");
        }

        const content = args.length ? args.join(" ").trim() : "Bạn đã bị quản trị viên xoá khỏi nhóm.";
        const invisiblePrefix = INVISIBLE.repeat(listUserID.length);
        const body = `${invisiblePrefix}${content}`;
        const mentions = listUserID.map((id, i) => ({
            id,
            tag: INVISIBLE,
            fromIndex: i
        }));

        const sendOpts = {
            isGroup: true,
            ...(event.isE2EE ? { isE2EE: true } : {})
        };

        try {
            const res = await api.sendMessage({ body, mentions }, threadID, event.messageID || null, sendOpts);
            if (res?.messageID) bot?.trackBotMessage?.(threadID, res.messageID);
            return res;
        } catch (err) {
            return reply(`❌ Không thể tag toàn bộ thành viên: ${err.message}`);
        }
    }
};
