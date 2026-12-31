module.exports = {
    name: "lyric",
    description: "Tìm lời bài hát (lyrics) qua lrclib.net",
    category: "Tiện ích",
    aliases: ["lyrics", "loibaihat"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const query = args.join(" ").trim();
        if (!query) return reply(`⚠️ Nhập tên bài hát! Ví dụ: ${prefix}lyric Lạc Trôi`);

        try {
            const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
            const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const list = await res.json();
            const item = Array.isArray(list) ? list.find((x) => x?.plainLyrics) : null;
            if (!item) return reply(`❌ Không tìm thấy lời bài hát cho "${query}".`);
            const lyrics = item.plainLyrics.trim().slice(0, 1800);
            return reply(
                `🎵 LỜI BÀI HÁT: ${item.trackName}\n` +
                `👤 Nghệ sĩ: ${item.artistName || "Không rõ"}\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lyrics}${item.plainLyrics.length > 1800 ? "\n...(đã rút gọn)" : ""}`
            );
        } catch (err) {
            return reply(`❌ Lỗi tìm lời bài hát: ${err.message}`);
        }
    }
};
