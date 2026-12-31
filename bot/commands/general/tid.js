module.exports = {
    name: "tid",
    description: "Lấy Thread ID (ID nhóm / cuộc trò chuyện hiện tại)",
    category: "Tiện ích",
    aliases: ["threadid", "boxid"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const { event, reply } = ctx;
        return reply(`💬 Thread ID: ${event.threadID}\n• Loại: ${event.isGroup ? "Nhóm chat" : "Chat 1-1"}${event.isE2EE ? " (E2EE)" : ""}`);
    }
};
