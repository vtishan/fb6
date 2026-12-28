const { getTimeGreetingConfig, setTimeGreetingConfig, getPrefix } = require("../../utils/settings");
const { checkPermission } = require("../../utils/permissions");
const { buildTimeGreetingText, TIME_GREETINGS } = require("../../utils/timeGreeting");

module.exports = {
    name: "chao",
    description: "Cấu hình tự động chào theo 4 khung giờ: 7H (Sáng), 11H (Trưa), 18H (Tối), 22H (Đêm)",
    category: "Tiện ích",
    aliases: ["chaotime", "timegreet"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { api, event, args, reply } = ctx;
        const prefix = getPrefix(event.threadID);
        const action = args[0]?.toLowerCase();

        if (!action || action === "status") {
            const isEnabled = getTimeGreetingConfig(event.threadID);
            return reply(
                `⏰ TỰ ĐỘNG CHÀO THEO GIỜ (7H - 11H - 18H - 22H)\n` +
                `━━━━━━━━━━━━━━\n` +
                `⚙️ Trạng thái: ${isEnabled ? "🟢 Đang BẬT" : "🔴 Đang TẮT"}\n\n` +
                `🕒 4 khung giờ (giờ Việt Nam):\n` +
                `• 07:00 — Chào buổi sáng\n` +
                `• 11:00 — Chào buổi trưa\n` +
                `• 18:00 — Chào buổi tối\n` +
                `• 22:00 — Chúc ngủ ngon\n\n` +
                `🛠️ Lệnh:\n` +
                `• ${prefix}chao on / off\n` +
                `• ${prefix}chao test [7|11|18|22]`
            );
        }

        const allowed = await checkPermission(api, event.threadID, event.senderID, 1);
        if (!allowed) {
            return reply("⛔ Bạn cần là QTV nhóm hoặc Admin Bot để bật/tắt hoặc thử nghiệm tính năng này!");
        }

        if (action === "on" || action === "bat") {
            setTimeGreetingConfig(event.threadID, true);
            return reply("✅ Đã BẬT tự động chào lúc 7H, 11H, 18H, 22H!");
        }

        if (action === "off" || action === "tat") {
            setTimeGreetingConfig(event.threadID, false);
            return reply("🛑 Đã TẮT tự động chào theo giờ 7H-11H-18H-22H!");
        }

        if (action === "test") {
            let hour = 7;
            const hourArg = args[1]?.toLowerCase();
            if (hourArg === "11" || hourArg === "trua") hour = 11;
            else if (hourArg === "18" || hourArg === "toi") hour = 18;
            else if (hourArg === "22" || hourArg === "dem" || hourArg === "ngon") hour = 22;

            const info = await api.getThreadInfo(event.threadID).catch(() => null);
            const text = buildTimeGreetingText(hour, info?.threadName || info?.name || "nhóm chat");
            await reply(text);
            return;
        }

        return reply(`⚠️ Cú pháp: ${prefix}chao [status|on|off|test 7|11|18|22]`);
    }
};
