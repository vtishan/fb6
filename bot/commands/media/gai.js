const fs = require("node:fs");
const path = require("node:path");

const dataPath = path.join(__dirname, "../../data/media/gai.json");

function getRandomVideo() {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            if (Array.isArray(list) && list.length > 0) {
                return list[Math.floor(Math.random() * list.length)];
            }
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
        const videoUrl = getRandomVideo();
        if (!videoUrl) return ctx.reply("❌ Không thể tải video gái xinh lúc này!");
        return ctx.replyMedia(videoUrl, "🌸 Video gái xinh dành cho bạn:");
    }
};
