const fs = require("node:fs");
const path = require("node:path");

const dataPath = path.join(__dirname, "../../data/media/anime.json");

function getRandomVideo() {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            if (Array.isArray(list) && list.length > 0) {
                return list[Math.floor(Math.random() * list.length)];
            }
        }
    } catch (e) {
        console.error("[MEDIA ANIME] Lỗi đọc anime.json:", e.message);
    }
    return null;
}

module.exports = {
    name: "anime",
    description: "Gửi link video Anime ngẫu nhiên",
    category: "Phương tiện",
    aliases: ["vdanime", "wibu"],
    cooldown: 3,
    permissions: 0,
    noPrefix: true,

    async execute(ctx) {
        const videoUrl = getRandomVideo();
        if (!videoUrl) return ctx.reply("❌ Không thể tải video Anime lúc này!");
        return ctx.replyMedia(videoUrl, "🌸 Video Anime dành cho bạn:");
    }
};
