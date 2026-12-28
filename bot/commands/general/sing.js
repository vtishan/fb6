const { searchYouTube } = require("../../utils/youtube");
const { formatDateTime } = require("../../utils/format");

module.exports = {
    name: "sing",
    description: "Tìm bài hát trên YouTube và trả về thông tin + link nghe trực tiếp",
    category: "Nhạc",
    aliases: ["play", "nhac", "music", "baihat", "audio"],
    cooldown: 5,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const query = args.join(" ").trim();
        if (!query) {
            return reply(`⚠️ Vui lòng nhập tên bài hát hoặc link YouTube!\n💡 Ví dụ: ${prefix}sing See You Again`);
        }

        try {
            const list = await searchYouTube(query, 1);
            if (!list.length) {
                return reply(`❌ Không tìm thấy bài hát nào với từ khóa: ${query}`);
            }

            const song = list[0];
            const timeStr = formatDateTime(new Date());
            return reply(
                `🎶 KẾT QUẢ TÌM NHẠC\n` +
                `━━━━━━━━━━━━━━\n` +
                `🎵 Tên bài: ${song.title}\n` +
                `👤 Kênh / Ca sĩ: ${song.channel}\n` +
                `⏱️ Thời lượng: ${song.duration}\n` +
                `🔗 Nghe tại: ${song.url}\n\n` +
                `🕒 ${timeStr}\n` +
                `(Lưu ý: fb6-main hiện gửi văn bản nên bot gửi link trực tiếp để bạn nghe ngay!)`
            );
        } catch (err) {
            return reply(`❌ Lỗi khi tìm bài hát: ${err.message}`);
        }
    }
};
