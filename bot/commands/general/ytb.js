const { searchYouTube } = require("../../utils/youtube");

module.exports = {
    name: "ytb",
    description: "Tìm kiếm 5 video YouTube và trả về danh sách link xem trực tiếp",
    category: "Phương tiện",
    aliases: ["video", "yt", "youtube"],
    cooldown: 5,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const query = args.join(" ").trim();
        if (!query) {
            return reply(`⚠️ Vui lòng nhập từ khóa tìm kiếm video YouTube hoặc dán link!\n💡 Ví dụ: ${prefix}ytb Doraemon tập 1`);
        }

        try {
            const list = await searchYouTube(query, 5);
            if (!list.length) {
                return reply(`❌ Không tìm thấy video nào với từ khóa: ${query}`);
            }

            const lines = list.map((item, idx) =>
                `${idx + 1}. ${item.title}\n` +
                `   ⏱️ ${item.duration} | 👤 ${item.channel}\n` +
                `   🔗 ${item.url}`
            );

            return reply(
                `🎬 KẾT QUẢ TÌM KIẾM YOUTUBE: "${query.slice(0, 40)}"\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lines.join("\n\n")}`
            );
        } catch (err) {
            return reply(`❌ Lỗi khi tìm kiếm YouTube: ${err.message}`);
        }
    }
};
