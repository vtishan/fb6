const fs = require("node:fs");
const path = require("node:path");
const { pickMediaVideo } = require("../../utils/mediaPicker");

const dataPath = path.join(__dirname, "../../data/media/sad.json");

function getRandomVideo(mediaCache) {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            return pickMediaVideo(list, mediaCache);
        }
    } catch (e) {
        console.error("[MEDIA SAD] Lỗi đọc sad.json:", e.message);
    }
    return null;
}

module.exports = {
    name: "sad",
    description: "Gửi link video tâm trạng / buồn ngẫu nhiên",
    category: "Phương tiện",
    aliases: ["mood", "tamtrang", "vdsad"],
    cooldown: 3,
    permissions: 0,
    noPrefix: true,

    async execute(ctx) {
        const videoUrl = getRandomVideo(ctx.bot?.mediaCache);
        if (!videoUrl) return ctx.reply("❌ Không thể tải video tâm trạng lúc này!");
        return ctx.replyMedia(videoUrl, "🌧️ Video tâm trạng:");
    }
};
