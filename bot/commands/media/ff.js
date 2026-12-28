const fs = require("node:fs");
const path = require("node:path");

const dataPath = path.join(__dirname, "../../data/media/ff.json");

function getRandomVideo() {
    try {
        if (fs.existsSync(dataPath)) {
            const list = JSON.parse(fs.readFileSync(dataPath, "utf8"));
            if (Array.isArray(list) && list.length > 0) {
                return list[Math.floor(Math.random() * list.length)];
            }
        }
    } catch (e) {
        console.error("[MEDIA FF] Lỗi đọc ff.json:", e.message);
    }
    return null;
}

module.exports = {
    name: "ff",
    description: "Gửi link video Free Fire ngẫu nhiên từ kho lưu trữ",
    category: "Phương tiện",
    aliases: ["freefire", "vdff"],
    cooldown: 3,
    permissions: 0,
    noPrefix: true,

    async execute(ctx) {
        const videoUrl = getRandomVideo();
        if (!videoUrl) return ctx.reply("❌ Không thể tải video Free Fire lúc này!");
        return ctx.replyMedia(videoUrl, "🔥 Video Free Fire ngẫu nhiên:");
    }
};
