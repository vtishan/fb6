const fs = require("node:fs");
const path = require("node:path");
const { pickMediaVideo } = require("../../utils/mediaPicker");

const dataPath = path.join(__dirname, "../../data/media/anime.json");

function getRandomVideo(mediaCache) {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            return pickMediaVideo(list, mediaCache);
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
        const videoUrl = getRandomVideo(ctx.bot?.mediaCache);
        if (!videoUrl) return ctx.reply("❌ Không thể tải video Anime lúc này!");
        return ctx.replyMedia(videoUrl, "🌸 Video Anime dành cho bạn:");
    }
};
