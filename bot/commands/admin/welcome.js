const {
    getWelcomeConfig,
    setWelcomeConfig,
    getAutoGreetingConfig,
    setAutoGreetingConfig,
    getTimeGreetingConfig,
    setTimeGreetingConfig,
    getPrefix
} = require("../../utils/settings");
const { buildWelcomeText } = require("../../utils/welcome");

module.exports = {
    name: "welcome",
    description: "Cấu hình hệ thống chào mừng thành viên mới và tự động chào hỏi",
    category: "Quản trị",
    aliases: ["setwelcome", "chaomung"],
    cooldown: 3,
    permissions: 1, // QTV nhóm

    async execute(ctx) {
        const { api, event, args, reply, getUserName } = ctx;
        const prefix = getPrefix(event.threadID);
        const action = args[0]?.toLowerCase();

        if (!action || action === "status") {
            const wc = getWelcomeConfig(event.threadID);
            const autoGreet = getAutoGreetingConfig(event.threadID);
            const timeGreet = getTimeGreetingConfig(event.threadID);

            return reply(
                `🎉 CẤU HÌNH CHÀO MỪNG NHÓM\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Chào thành viên mới: ${wc.enabled ? "🟢 BẬT" : "🔴 TẮT"}\n` +
                `• Chào lại (hi/chào/hello): ${autoGreet ? "🟢 BẬT" : "🔴 TẮT"}\n` +
                `• Chào 7h-11h-18h-22h: ${timeGreet ? "🟢 BẬT" : "🔴 TẮT"}\n` +
                `• Lời chào tùy chỉnh: ${wc.message ? wc.message : "(Mặc định)"}\n\n` +
                `💡 Biến hỗ trợ: {user}, {username}, {server}, {memberCount}\n` +
                `🛠️ Lệnh:\n` +
                `• ${prefix}welcome on / off\n` +
                `• ${prefix}welcome test\n` +
                `• ${prefix}welcome message <nội dung|default>\n` +
                `• ${prefix}welcome autogreet on/off\n` +
                `• ${prefix}welcome chao on/off`
            );
        }

        if (action === "on" || action === "bat") {
            setWelcomeConfig(event.threadID, { enabled: true });
            return reply("✅ Đã BẬT tính năng chào mừng thành viên mới!");
        }

        if (action === "off" || action === "tat") {
            setWelcomeConfig(event.threadID, { enabled: false });
            return reply("🛑 Đã TẮT tính năng chào mừng thành viên mới!");
        }

        if (action === "test") {
            const wc = getWelcomeConfig(event.threadID);
            const info = await api.getThreadInfo(event.threadID).catch(() => null);
            const userName = await getUserName(event.senderID);
            const text = buildWelcomeText({
                userName,
                userID: event.senderID,
                threadName: info?.threadName || info?.name || "nhóm chat",
                memberCount: info?.participantIDs?.length || 1,
                customMessage: wc.message
            });
            return reply(text);
        }

        if (action === "message" || action === "msg") {
            const content = args.slice(1).join(" ").trim();
            if (!content) {
                return reply(
                    `⚠️ Vui lòng nhập nội dung lời chào!\n` +
                    `• Ví dụ: ${prefix}welcome message Chào mừng {user} đến với {server}!\n` +
                    `• Gõ ${prefix}welcome message default để khôi phục mặc định.`
                );
            }
            if (content.toLowerCase() === "default") {
                setWelcomeConfig(event.threadID, { message: null });
                return reply("✅ Đã đặt lại lời chào mừng về mặc định!");
            }
            setWelcomeConfig(event.threadID, { message: content });
            return reply(`✅ Đã cập nhật lời chào mừng mới:\n${content}`);
        }

        if (action === "autogreet") {
            const status = args[1]?.toLowerCase();
            if (status === "on" || status === "bat") {
                setAutoGreetingConfig(event.threadID, true);
                return reply("✅ Đã BẬT tự động chào lại khi thành viên nhắn hi, chào, hello!");
            }
            if (status === "off" || status === "tat") {
                setAutoGreetingConfig(event.threadID, false);
                return reply("🛑 Đã TẮT tự động chào lại khi thành viên nhắn hi, chào, hello!");
            }
            return reply(`⚠️ Cách dùng: ${prefix}welcome autogreet on/off`);
        }

        if (action === "chao" || action === "time") {
            const status = args[1]?.toLowerCase();
            if (status === "on" || status === "bat") {
                setTimeGreetingConfig(event.threadID, true);
                return reply("✅ Đã BẬT tự động chào theo giờ: 7H, 11H, 18H, 22H!");
            }
            if (status === "off" || status === "tat") {
                setTimeGreetingConfig(event.threadID, false);
                return reply("🛑 Đã TẮT tự động chào theo giờ 7H-11H-18H-22H!");
            }
            return reply(`⚠️ Cách dùng: ${prefix}welcome chao on/off`);
        }

        return reply(`⚠️ Tùy chọn không hợp lệ! Gõ ${prefix}welcome để xem hướng dẫn.`);
    }
};
