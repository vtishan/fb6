const fs = require("node:fs");
const path = require("node:path");
const { getPrefix } = require("../../utils/settings");
const { formatShortUptime } = require("../../utils/format");

const DEFAULT_CATEGORY = "ff";
const mediaDir = path.join(__dirname, "../../data/media");

function getRandomVideo(category = DEFAULT_CATEGORY) {
    try {
        if (category && category.toLowerCase() !== "all") {
            const cleanName = category.toLowerCase().replace(".json", "");
            const specificFile = path.join(mediaDir, `${cleanName}.json`);
            if (fs.existsSync(specificFile)) {
                const list = JSON.parse(fs.readFileSync(specificFile, "utf8"));
                if (Array.isArray(list) && list.length > 0) {
                    return { url: list[Math.floor(Math.random() * list.length)], category: cleanName };
                }
            }
        }

        if (fs.existsSync(mediaDir)) {
            const files = fs.readdirSync(mediaDir).filter((f) => f.endsWith(".json"));
            const videos = [];
            for (const file of files) {
                try {
                    const list = JSON.parse(fs.readFileSync(path.join(mediaDir, file), "utf8"));
                    if (Array.isArray(list)) videos.push(...list);
                } catch {}
            }
            if (videos.length > 0) {
                return { url: videos[Math.floor(Math.random() * videos.length)], category: "all" };
            }
        }
    } catch (e) {
        console.error("[SAILENH] Lỗi tải video:", e.message);
    }
    return null;
}

async function handlePrefixOnly(ctx, category = DEFAULT_CATEGORY) {
    const currentPrefix = ctx.prefix || getPrefix(ctx.event.threadID);
    const uptimeStr = formatShortUptime(process.uptime());
    const videoData = getRandomVideo(category);

    const text = `⏱️ Uptime: ${uptimeStr}\n⚜️ Cậu chưa nhập lệnh! Gõ ${currentPrefix}help để xem danh sách lệnh.`;
    if (videoData?.url && typeof ctx.replyMedia === "function") {
        return await ctx.replyMedia(videoData.url, text);
    }
    await ctx.reply(videoData?.url ? `${text}\n🎬 Video (${videoData.category}): ${videoData.url}` : text);
}

async function handleWrongCommand(ctx, { cmdName, prefix, isDoublePrefix }) {
    const currentPrefix = prefix || getPrefix(ctx.event.threadID);
    const text = isDoublePrefix
        ? `⚠️ Bạn đã nhập 2 lần prefix! (VD: ${currentPrefix}help)`
        : `❌ Lệnh ${currentPrefix}${cmdName} không tồn tại! Gõ ${currentPrefix}help để xem lệnh.`;
    await ctx.reply(text);
}

module.exports = {
    name: "sailenh",
    description: "Gửi thời gian bot online kèm link video theo chủ đề",
    category: "Tiện ích",
    aliases: ["uptvid", "vd"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const category = ctx.args?.[0] || DEFAULT_CATEGORY;
        await handlePrefixOnly(ctx, category);
    },

    DEFAULT_CATEGORY,
    handlePrefixOnly,
    handleWrongCommand,
    getRandomVideo
};
