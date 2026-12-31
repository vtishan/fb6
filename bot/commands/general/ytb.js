const { searchYouTube, downloadVideo, cleanupFile, isDirectYouTubeUrl } = require("../../utils/youtube");
const { formatDateTime, logBot, ANSI } = require("../../utils/format");

async function safeUnsend(ctx, messageID) {
    if (!messageID) return;
    try {
        await ctx.api.unsendMessage(messageID, {
            threadID: ctx.event.threadID,
            isGroup: Boolean(ctx.event.isGroup),
            isE2EE: Boolean(ctx.event.isE2EE)
        });
        ctx.bot.forgetBotMessage?.(ctx.event.threadID, messageID);
    } catch {}
}

async function sendVideoItem(ctx, item) {
    let dl = null;
    let loadingMsg = null;
    const cacheKey = `yt_video:${item.id || item.url}`;
    const sendOpts = {
        isGroup: Boolean(ctx.event.isGroup),
        ...(ctx.event.isE2EE ? { isE2EE: true } : {})
    };
    try {
        // 1. Thử gửi tức thì từ cache (bỏ qua tải yt-dlp/ffmpeg & upload lại)
        const fastCaption =
            `🎬 ${item.title}\n` +
            `👤 Kênh: ${item.channel}\n` +
            `⏱️ Thời lượng: ${item.duration} | ⚡ Gửi nhanh từ cache\n` +
            `🕒 ${formatDateTime(new Date())}`;
        const fast = await ctx.bot.sendCachedMediaByKey?.(
            cacheKey,
            fastCaption,
            ctx.event.threadID,
            ctx.event.messageID || null,
            sendOpts
        );
        if (fast) {
            logBot("YTB", `Đã gửi nhanh video từ cache!`, ANSI.green);
            return fast;
        }

        // 2. Chưa có cache → tải bằng yt-dlp/ffmpeg và lưu mediaID
        logBot("YTB", `Bắt đầu tải video: "${item.title}" (${item.duration})`, ANSI.cyan);
        loadingMsg = await ctx.reply(`⏳ Đang tải video:\n🎬 ${item.title}\nVui lòng chờ giây lát…`);

        dl = await downloadVideo(item.url || item.id);
        const sizeMB = (dl.fileSize / 1024 / 1024).toFixed(2);
        logBot("YTB", `Đã tải xong ${dl.fileName} (${sizeMB} MB) — đang gửi lên Messenger…`, ANSI.blue);

        const caption =
            `🎬 ${item.title}\n` +
            `👤 Kênh: ${item.channel}\n` +
            `⏱️ Thời lượng: ${item.duration} | 📦 ${sizeMB} MB\n` +
            `🕒 ${formatDateTime(new Date())}`;

        const sent = await ctx.replyFile(dl.filePath, caption, {
            mimeType: "video/mp4",
            filename: dl.fileName,
            fallbackUrl: item.url,
            cacheKey
        });
        logBot("YTB", `Đã gửi video thành công!`, ANSI.green);
        return sent;
    } catch (err) {
        logBot("YTB LỖI", err.message, ANSI.red);
        return ctx.reply(`❌ Lỗi tải video: ${err.message}\n🔗 Link xem trực tiếp: ${item.url}`);
    } finally {
        if (loadingMsg?.messageID) {
            await safeUnsend(ctx, loadingMsg.messageID);
            logBot("YTB", `Đã gỡ tin nhắn chờ tải (${loadingMsg.messageID})`, ANSI.gray);
        }
        if (dl?.filePath) {
            cleanupFile(dl.filePath);
            logBot("YTB", `Đã xóa file tạm ${dl.fileName}`, ANSI.gray);
        }
    }
}

module.exports = {
    name: "ytb",
    sendVideoItem,
    description: "Tìm 10 video YouTube, reply số 1-10 để tải và gửi video MP4",
    category: "Phương tiện",
    aliases: ["video", "yt", "youtube"],
    cooldown: 5,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix, bot, event } = ctx;
        const query = args.join(" ").trim();
        if (!query) {
            return reply(`⚠️ Vui lòng nhập từ khóa tìm kiếm video YouTube hoặc dán link!\n💡 Ví dụ: ${prefix}ytb Doraemon tập 1`);
        }

        try {
            logBot("YTB", `Đang tìm kiếm YouTube: "${query}"`, ANSI.cyan);
            const list = await searchYouTube(query, isDirectYouTubeUrl(query) ? 1 : 10);
            if (!list.length) {
                logBot("YTB", `Không tìm thấy kết quả cho "${query}"`, ANSI.yellow);
                return reply(`❌ Không tìm thấy video nào với từ khóa: ${query}`);
            }

            if (list.length === 1 && isDirectYouTubeUrl(query)) {
                return await sendVideoItem(ctx, list[0]);
            }

            logBot("YTB", `Tìm thấy ${list.length} video cho "${query}" — chờ người dùng chọn…`, ANSI.green);
            const lines = list.map((item, idx) =>
                `${idx + 1}. ${item.title}\n   ⏱️ ${item.duration} | 👤 ${item.channel}`
            );

            const sent = await reply(
                `🎬 KẾT QUẢ TÌM VIDEO: "${query.slice(0, 40)}"\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lines.join("\n\n")}\n\n` +
                `👉 Reply số 1-${list.length} để bot tải video MP4 gửi lên (gõ "hủy" để hủy, hết hạn sau 90s).`
            );

            bot.registerReply(sent?.messageID, {
                commandName: this.name,
                threadID: event.threadID,
                authorID: event.senderID,
                items: list,
                ttlMs: 90000
            });
        } catch (err) {
            logBot("YTB LỖI", err.message, ANSI.red);
            return reply(`❌ Lỗi khi tìm kiếm YouTube: ${err.message}`);
        }
    },

    async handleReply(ctx, pending) {
        const text = String(ctx.event.body || "").trim().toLowerCase();
        if (text === "hủy" || text === "huy" || text === "cancel") {
            ctx.bot.clearReply(pending);
            await safeUnsend(ctx, pending.messageID);
            logBot("YTB", `Người dùng đã hủy chọn video`, ANSI.yellow);
            return ctx.reply("✅ Đã hủy chọn video.");
        }

        const num = parseInt(text, 10);
        if (Number.isNaN(num) || String(num) !== text || num < 1 || num > pending.items.length) {
            return ctx.reply(`⚠️ Vui lòng reply đúng số từ 1 đến ${pending.items.length}!`);
        }

        ctx.bot.clearReply(pending);
        await safeUnsend(ctx, pending.messageID);
        logBot("YTB", `Người dùng chọn số ${num} — đã gỡ danh sách video`, ANSI.gray);
        const chosen = pending.items[num - 1];
        return await sendVideoItem(ctx, chosen);
    }
};
