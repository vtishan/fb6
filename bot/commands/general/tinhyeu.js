const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "tinhyeu",
    description: "Đo độ hợp nhau giữa 2 người",
    category: "Tiện ích",
    aliases: ["ty", "love", "ship"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, getUserName } = ctx;
        const targetID = extractTargetUserID(event, args);
        if (!targetID) return reply("💘 Tag hoặc reply người bạn muốn ghép đôi đi nè!");
        const [a, b] = await Promise.all([getUserName(event.senderID), getUserName(targetID)]);
        const pct = Math.floor(Math.random() * 101);
        const filled = Math.round(pct / 10);
        const bar = `${"❤".repeat(Math.min(5, Math.ceil(filled / 2)))}${"🤍".repeat(Math.max(0, 5 - Math.ceil(filled / 2)))}`;
        const comment = pct >= 85
            ? "Định mệnh trời sinh, cưới ngay kẻo lỡ! 💍"
            : pct >= 60
                ? "Cũng hợp phết đó, mạnh dạn nhắn tin đi! 🥰"
                : pct >= 35
                    ? "Hơi lửng lơ, cần rủ đi trà sữa gấp! 🧋"
                    : "Thôi làm bạn cho bền vững đi nha... 🤡";
        return reply(
            `💘 ĐO ĐỘ HỢP NHAU\n` +
            `━━━━━━━━━━━━━━\n` +
            `${a} × ${b}\n` +
            `${bar} ${pct}%\n` +
            `• Nhận xét: ${comment}`
        );
    }
};
