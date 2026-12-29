const fs = require("node:fs");
const path = require("node:path");
const { pickMediaVideo } = require("../../utils/mediaPicker");

const dataPath = path.join(__dirname, "../../data/media/trai.json");

function getRandomVideo(mediaCache) {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            return pickMediaVideo(list, mediaCache);
        }
    } catch (e) {
        console.error("[MEDIA TRAI] Lỗi đọc trai.json:", e.message);
    }
    return null;
}

module.exports = {
    name: "trai",
    description: "Gửi link video trai đẹp ngẫu nhiên",
    category: "Phương tiện",
    aliases: ["boy", "vdtrai", "traidep"],
    cooldown: 3,
    permissions: 0,
    noPrefix: true,

    async execute(ctx) {
        const videoUrl = getRandomVideo(ctx.bot?.mediaCache);
        if (!videoUrl) return ctx.reply("❌ Không thể tải video trai đẹp lúc này!");
        return ctx.replyMedia(videoUrl, "✨ Video trai đẹp:");
    }
};
