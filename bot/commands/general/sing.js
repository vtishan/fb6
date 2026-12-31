const { searchYouTube, downloadAudio, cleanupFile, isDirectYouTubeUrl } = require("../../utils/youtube");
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

async function sendAudioItem(ctx, item) {
    let dl = null;
    let loadingMsg = null;
    const cacheKey = `yt_audio:${item.id || item.url}`;
    const sendOpts = {
        isGroup: Boolean(ctx.event.isGroup),
        ...(ctx.event.isE2EE ? { isE2EE: true } : {})
    };
    try {
        // 1. Thử gửi tức thì từ cache (bỏ qua tải yt-dlp & upload lại)
        const fast = await ctx.bot.sendCachedMediaByKey?.(
            cacheKey,
            "",
            ctx.event.threadID,
            ctx.event.messageID || null,
            sendOpts
        );
        if (fast) {
            await ctx.reply(
                `🎶 ${item.title}\n` +
                `👤 Kênh: ${item.channel}\n` +
                `⏱️ Thời lượng: ${item.duration} | ⚡ Gửi nhanh từ cache\n` +
                `🕒 ${formatDateTime(new Date())}`
            );
            logBot("SING", `Đã gửi nhanh âm thanh từ cache!`, ANSI.green);
            return fast;
        }

        // 2. Chưa có cache → tải bằng yt-dlp và lưu mediaID
        logBot("SING", `Bắt đầu tải âm thanh: "${item.title}" (${item.duration})`, ANSI.cyan);
        loadingMsg = await ctx.reply(`⏳ Đang tải âm thanh:\n🎵 ${item.title}\nVui lòng chờ giây lát…`);

        dl = await downloadAudio(item.url || item.id);
        const sizeMB = (dl.fileSize / 1024 / 1024).toFixed(2);
        logBot("SING", `Đã tải xong ${dl.fileName} (${sizeMB} MB) — đang gửi lên Messenger…`, ANSI.blue);

        const caption =
            `🎶 ${item.title}\n` +
            `👤 Kênh: ${item.channel}\n` +
            `⏱️ Thời lượng: ${item.duration} | 📦 ${sizeMB} MB\n` +
            `🕒 ${formatDateTime(new Date())}`;

        const sent = await ctx.replyFile(dl.filePath, "", {
            mimeType: dl.fileName.endsWith(".m4a") ? "audio/mp4" : "audio/mpeg",
            filename: dl.fileName,
            fallbackUrl: item.url,
            cacheKey
        });

        // Messenger voice clip không hiện text chung trong bong bóng sóng âm → gửi kèm tin nhắn thông tin bài hát
        await ctx.reply(caption);
        logBot("SING", `Đã gửi âm thanh + thông tin bài hát thành công!`, ANSI.green);
        return sent;
    } catch (err) {
        logBot("SING LỖI", err.message, ANSI.red);
        return ctx.reply(`❌ Lỗi tải âm thanh: ${err.message}\n🔗 Link nghe trực tiếp: ${item.url}`);
    } finally {
        if (loadingMsg?.messageID) {
            await safeUnsend(ctx, loadingMsg.messageID);
            logBot("SING", `Đã gỡ tin nhắn chờ tải (${loadingMsg.messageID})`, ANSI.gray);
        }
        if (dl?.filePath) {
            cleanupFile(dl.filePath);
            logBot("SING", `Đã xóa file tạm ${dl.fileName}`, ANSI.gray);
        }
    }
}

module.exports = {
    name: "sing",
    sendAudioItem,
    description: "Tìm 10 bài hát trên YouTube, reply số 1-10 để tải và gửi âm thanh",
    category: "Nhạc",
    aliases: ["play", "nhac", "music", "baihat", "audio"],
    cooldown: 5,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix, bot, event } = ctx;
        const query = args.join(" ").trim();
        if (!query) {
            return reply(`⚠️ Vui lòng nhập tên bài hát hoặc link YouTube!\n💡 Ví dụ: ${prefix}sing See You Again`);
        }

        try {
            logBot("SING", `Đang tìm kiếm YouTube: "${query}"`, ANSI.cyan);
            const list = await searchYouTube(query, isDirectYouTubeUrl(query) ? 1 : 10);
            if (!list.length) {
                logBot("SING", `Không tìm thấy kết quả cho "${query}"`, ANSI.yellow);
                return reply(`❌ Không tìm thấy bài hát nào với từ khóa: ${query}`);
            }

            if (list.length === 1 && isDirectYouTubeUrl(query)) {
                return await sendAudioItem(ctx, list[0]);
            }

            logBot("SING", `Tìm thấy ${list.length} bài hát cho "${query}" — chờ người dùng chọn…`, ANSI.green);
            const lines = list.map((item, idx) =>
                `${idx + 1}. ${item.title}\n   ⏱️ ${item.duration} | 👤 ${item.channel}`
            );

            const sent = await reply(
                `🎵 KẾT QUẢ TÌM NHẠC: "${query.slice(0, 40)}"\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lines.join("\n\n")}\n\n` +
                `👉 Reply số 1-${list.length} để bot tải âm thanh gửi lên (gõ "hủy" để hủy, hết hạn sau 90s).`
            );

            bot.registerReply(sent?.messageID, {
                commandName: this.name,
                threadID: event.threadID,
                authorID: event.senderID,
                items: list,
                ttlMs: 90000
            });
        } catch (err) {
            logBot("SING LỖI", err.message, ANSI.red);
            return reply(`❌ Lỗi khi tìm bài hát: ${err.message}`);
        }
    },

    async handleReply(ctx, pending) {
        const text = String(ctx.event.body || "").trim().toLowerCase();
        if (text === "hủy" || text === "huy" || text === "cancel") {
            ctx.bot.clearReply(pending);
            await safeUnsend(ctx, pending.messageID);
            logBot("SING", `Người dùng đã hủy chọn bài hát`, ANSI.yellow);
            return ctx.reply("✅ Đã hủy chọn bài hát.");
        }

        const num = parseInt(text, 10);
        if (Number.isNaN(num) || String(num) !== text || num < 1 || num > pending.items.length) {
            return ctx.reply(`⚠️ Vui lòng reply đúng số từ 1 đến ${pending.items.length}!`);
        }

        ctx.bot.clearReply(pending);
        await safeUnsend(ctx, pending.messageID);
        logBot("SING", `Người dùng chọn số ${num} — đã gỡ danh sách nhạc`, ANSI.gray);
        const chosen = pending.items[num - 1];
        return await sendAudioItem(ctx, chosen);
    }
};
