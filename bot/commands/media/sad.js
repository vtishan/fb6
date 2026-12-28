const fs = require("node:fs");
const path = require("node:path");

const dataPath = path.join(__dirname, "../../data/media/sad.json");

function getRandomVideo() {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            if (Array.isArray(list) && list.length > 0) {
                return list[Math.floor(Math.random() * list.length)];
            }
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
        const videoUrl = getRandomVideo();
        if (!videoUrl) return ctx.reply("❌ Không thể tải video tâm trạng lúc này!");
        return ctx.replyMedia(videoUrl, "🌧️ Video tâm trạng:");
    }
};
