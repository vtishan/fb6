const { getDevelopers } = require("../../utils/permissions");

module.exports = {
    name: "sos",
    description: "Gửi báo cáo lỗi / vấn đề trực tiếp tới Developer",
    category: "Tiện ích",
    aliases: ["baocao", "report", "bug"],
    usage: [
        "{prefix}sos <mô tả vấn đề> — Gửi báo cáo trực tiếp tới Developer",
        "Reply tin nhắn bị lỗi kèm {prefix}sos <mô tả> — Kèm trích dẫn tin nhắn"
    ],
    cooldown: 10,
    permissions: 0, // Mọi người dùng đều có thể báo cáo

    async execute(ctx) {
        const { api, event, args, bot, reply, getUserName, prefix } = ctx;
        const reportText = args.join(" ").trim();
        const replyMsg = event.messageReply || null;
        const replySnippet = typeof replyMsg?.body === "string" ? replyMsg.body.trim().slice(0, 300) : "";

        if (!reportText && !replySnippet) {
            return reply(
                `⚠️ Vui lòng nhập nội dung cần báo cáo!\n` +
                `💡 Ví dụ: ${prefix}sos Bot bị lỗi lệnh sing trong box mình\n` +
                `• Hoặc reply tin nhắn bị lỗi kèm ${prefix}sos <mô tả>`
            );
        }

        const devIDs = getDevelopers().map(String).filter(Boolean);
        if (!devIDs.length) {
            return reply("❌ Hiện chưa có Developer nào được cấu hình để nhận báo cáo.");
        }

        const senderName = await getUserName(event.senderID);
        let sourceLabel = `Chat 1-1 (${event.threadID})`;
        if (event.isGroup) {
            let boxName = String(event.threadID);
            try {
                const info = await api.getThreadInfo(String(event.threadID));
                if (info?.threadName || info?.name) boxName = info.threadName || info.name;
            } catch {}
            sourceLabel = `Box: ${boxName} (${event.threadID})`;
        }

        const timeStr = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
        const dmText =
            `🆘 BÁO CÁO SOS TỪ NGƯỜI DÙNG\n` +
            `━━━━━━━━━━━━━━\n` +
            `👤 Người báo cáo: ${senderName} (${event.senderID})\n` +
            `📍 Nguồn: ${sourceLabel}\n` +
            `📝 Nội dung:\n${reportText || "(Không kèm mô tả)"}\n` +
            (replySnippet ? `\n↩ Tin nhắn kèm theo:\n${replySnippet}\n` : "") +
            `\n🕒 ${timeStr}`;

        let sent = 0;
        for (const devID of devIDs) {
            try {
                const res = await api.sendMessage(dmText, devID, null, { isGroup: false });
                if (res?.messageID) bot?.trackBotMessage?.(devID, res.messageID);
                sent++;
            } catch {}
        }

        if (sent === 0) {
            return reply("❌ Không gửi được báo cáo tới Developer lúc này. Vui lòng thử lại sau.");
        }

        return reply(
            `🚨 Đã hét lên tới tai 👑 VUA (${sent} người) rồi nha!\n` +
            `💡 Ngồi yên hóng đi, VUA mà rảnh là xử liền!`
        );
    }
};
