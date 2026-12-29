const fs = require("node:fs");
const path = require("node:path");
const { pickMediaVideo } = require("../../utils/mediaPicker");

const dataPath = path.join(__dirname, "../../data/media/gai.json");

function getRandomVideo(mediaCache) {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            return pickMediaVideo(list, mediaCache);
        }
    } catch (e) {
        console.error("[MEDIA GAI] Lỗi đọc gai.json:", e.message);
    }
    return null;
}

module.exports = {
    name: "gai",
    description: "Gửi link video gái xinh ngẫu nhiên",
    category: "Phương tiện",
    aliases: ["gái", "girl", "vdgai", "vdgái"],
    cooldown: 3,
    permissions: 0,
    noPrefix: true,

    async execute(ctx) {
        const videoUrl = getRandomVideo(ctx.bot?.mediaCache);
        if (!videoUrl) return ctx.reply("❌ Không thể tải video gái xinh lúc này!");
        return ctx.replyMedia(videoUrl, "🌸 Video gái xinh dành cho bạn:");
    }
};
