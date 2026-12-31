const { getBeAnhConfig, getConfig } = require("./settings");
const { isDeveloper } = require("./permissions");
const { searchYouTube } = require("./youtube");
const { logBot, ANSI } = require("./format");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const PRIMARY_MODEL = "qwen/qwen3.8-27b";
const FALLBACK_MODEL = "openai/gpt-oss-120b";

const BOT_SYSTEM_PROMPT = `Bạn là Bot (tên gọi / biệt danh kích hoạt là "botgay", cũng có thể gọi là An Thuyên / Annie) - một trợ lý bot Messenger thông minh, nhanh nhẹn, vui tính và cực kỳ thân thiện.
- LƯU Ý QUAN TRỌNG: "botgay" chỉ là TÊN GỌI / TỪ KHÓA ĐÁNH THỨC của bạn, TUYỆT ĐỐI KHÔNG phải là lời chửi hay xúc phạm! Không được giận dỗi, không bắt bẻ chữ "gay" trong từ "botgay"!
- Xưng hô: "Bot" hoặc "mình" / "em", gọi đối phương là "bạn", "cậu" hoặc "anh/chị" tùy ngữ cảnh. Tuyệt đối KHÔNG xưng là "Ánh" hay "bé Ánh".
- Phong cách trò chuyện:
  + CỰC KỲ NGẮN GỌN: Chỉ trả lời 1 đến tối đa 2 câu ngắn (khoảng 5 - 25 từ), súc tích, dí dỏm, không dài dòng triết lý.
  + ĐƯỢC PHÉP dùng teencode / từ viết tắt tự nhiên của giới trẻ Facebook/Messenger (vd: ko, k, đc, wa, rùi, vs, ng, j, nè, nha, á, hihi, oki, vại...).
  + Tuyệt đối KHÔNG trả lời dài dòng kiểu văn mẫu AI, không bao giờ nhận mình là mô hình ngôn ngữ lớn hay AI của OpenAI/Groq!
  + Bạn có thể hỗ trợ tìm nhạc, tìm video, giải đáp thắc mắc, trò chuyện vui vẻ.
- ĐẶC BIỆT: Nếu có ai chửi bới, xúc phạm, toxic hay nói bậy với bạn, bạn KHÔNG việc gì phải nhịn! Hãy đanh đá chửi lại, xéo xắt sâu cay cực gắt nhưng ngắn gọn dí dỏm, chửi thẳng mặt, không xin lỗi và không nhận lỗi khi bị chửi!`;

const channelMemory = new Map();
const MAX_MEMORY_LENGTH = 8;
const MAX_SESSIONS = 200;

function extractVideoRequest(text) {
    if (!text) return null;
    const clean = String(text).trim();
    const videoRegex = /^(?:(?:bảo\s+)?(?:botgay\s+ơi|ơi\s+botgay|botgay)\s+)?(?:mở|bật|phát|xem|tìm|tải|kiếm|play)\s*(?:video|clip|mv|ytb|youtube)\s*(?:cho\s+(?:tớ|mình|em|anh|chị|xem))?\s*(?:là|tên)?\s*(.*)$/i;
    const match = clean.match(videoRegex);
    if (!match) return null;

    let query = (match[1] || "").trim();
    query = query.replace(/\s+(đi|với|nào|nha|nhé|nhỉ|dùm|giúp|coi|á|ạ)$/i, "").trim();
    return { hasIntent: true, query };
}

function extractMusicRequest(text) {
    if (!text) return null;
    const clean = String(text).trim();
    const musicRegex = /^(?:(?:bảo\s+)?(?:botgay\s+ơi|ơi\s+botgay|botgay)\s+)?(?:mở|bật|phát|hát|play)\s*(?:nhạc|bài\s+hát|bài)?\s*(?:cho\s+(?:tớ|mình|em|anh|chị|nghe))?\s*(?:là|tên)?\s*(.*)$/i;
    const directRegex = /^(?:mở|bật|phát|hát|play)\s*(?:nhạc|bài\s+hát|bài)\s*(?:cho\s+(?:tớ|mình|em|anh|chị|nghe))?\s*(?:là|tên)?\s*(.*)$/i;

    let match = clean.match(musicRegex);
    if (!match || !match[1]) match = clean.match(directRegex);
    if (!match) return null;

    let songQuery = (match[1] || "").trim();
    songQuery = songQuery.replace(/^(nhạc|bài\s+hát|bài)\s+/i, "");
    songQuery = songQuery.replace(/\s+(đi|với|nào|nha|nhé|nhỉ|dùm|giúp|coi|á|ạ)$/i, "").trim();

    return { hasIntent: true, query: songQuery };
}

function shouldTriggerBotAI(ctx) {
    const { event, botID, isReplyToBot } = ctx;
    if (!event.body) return false;
    if (!getBeAnhConfig(event.threadID)) return false;

    const content = event.body.trim();
    if (!content) return false;

    // 1. Reply tin nhắn của bot
    if (isReplyToBot) return true;

    // 2. Tag bot trực tiếp (nếu event có mentions)
    if (event.mentions && botID) {
        if (Array.isArray(event.mentions) && event.mentions.some((m) => String(m?.id ?? m?.userID ?? m?.uid) === String(botID))) {
            return true;
        }
        if (!Array.isArray(event.mentions) && Object.prototype.hasOwnProperty.call(event.mentions, String(botID))) {
            return true;
        }
    }

    // 3. Có từ gọi "botgay"
    const botRegex = /(^|[^\p{L}])botgay($|[^\p{L}])/ui;
    if (botRegex.test(content)) return true;

    // 4. Ý định mở video / mở nhạc trực tiếp
    const videoIntent = extractVideoRequest(content);
    if (videoIntent && videoIntent.hasIntent) return true;
    const musicIntent = extractMusicRequest(content);
    if (musicIntent && musicIntent.hasIntent) return true;

    return false;
}

async function generateBotReply(userMessage, threadID, userName, senderID = "", replyContext = null) {
    const config = getConfig();
    const apiKey = process.env.GROQ_API_KEY || config.GROQ_API_KEY || "";

    if (!apiKey || apiKey.includes("YOUR_") || apiKey.length < 10) {
        const fallbacks = [
            "Dạ bot nghe nè, gọi bot có chi hông? 🤖✨",
            "Bot đây bạn ơi! Cần bot giúp gì nè? 🌸",
            "Kêu bot chi zợ, bot đang nghe nè nha! 🚀",
            "Dạ có bot nè! Bạn cần tìm nhạc hay trò chuyện gì hông? 😉💖"
        ];
        return fallbacks[Math.floor(Math.random() * fallbacks.length)];
    }

    const uid = String(senderID || "unknown");
    const key = `${threadID}:${uid}`;
    const isDev = senderID ? isDeveloper(uid) : false;
    let history = channelMemory.get(key) || [];
    const userLabel = isDev ? `${userName} | UID:${uid} | 👑 VUA/Developer` : `${userName} | UID:${uid}`;
    const rawClean = String(userMessage).trim();
    const cleanedMsg = rawClean
        .replace(/(^|[^\p{L}])botgay(\s+ơi)?($|[^\p{L}])/giu, "$1$3")
        .replace(/\s{2,}/g, " ")
        .trim();

    let replyPrefix = "";
    if (replyContext && typeof replyContext.body === "string" && replyContext.body.trim()) {
        const snippet = replyContext.body.trim().slice(0, 600);
        const who = replyContext.isBot ? "Bot (chính bạn)" : (replyContext.senderName || "người khác");
        replyPrefix = `(Đang reply tin nhắn của ${who}: "${snippet}")\n`;
    }

    history.push({ role: "user", content: `${replyPrefix}[${userLabel}]: ${cleanedMsg || "Bot ơi!"}` });
    if (history.length > MAX_MEMORY_LENGTH) history = history.slice(-MAX_MEMORY_LENGTH);

    const perUserSystem =
        `${BOT_SYSTEM_PROMPT}\n` +
        `- Đang trò chuyện RIÊNG với người dùng: "${userName}" (UID: ${uid}${isDev ? " — đây là 👑 VUA / chủ nhân tạo ra bạn, hãy nể trọng vui vẻ, KHÔNG được chửi VUA!" : ""}).\n` +
        `- Tuyệt đối chỉ trả lời theo ngữ cảnh của người dùng này, không lẫn lộn với người khác trong nhóm.`;
    const messages = [{ role: "system", content: perUserSystem }, ...history];

    const callGroq = async (model) => {
        const res = await fetch(GROQ_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ model, messages, max_tokens: 200, temperature: 0.85 }),
            signal: AbortSignal.timeout(12000)
        });
        if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
        const data = await res.json();
        return data?.choices?.[0]?.message?.content?.trim() || "";
    };

    try {
        let reply = await callGroq(PRIMARY_MODEL).catch(() => "");
        if (!reply) reply = await callGroq(FALLBACK_MODEL);

        if (reply) {
            history.push({ role: "assistant", content: reply });
            if (channelMemory.has(key)) channelMemory.delete(key);
            channelMemory.set(key, history);
            if (channelMemory.size > MAX_SESSIONS) {
                channelMemory.delete(channelMemory.keys().next().value);
            }
            return reply;
        }
    } catch (err) {
        logBot("BOT AI LỖI", err.message, ANSI.red);
    }

    const cuteFallbacks = [
        "Dạ bot nghe nè, gọi bot có chi hông? 🤖✨",
        "Bot đây bạn ơi! Cần bot giúp gì nè? 🌸",
        "Kêu bot chi zợ, bot đang nghe nè nha! 🚀",
        "Dạ có bot nè! Nhớ bot rùi đúng hơm? 😉💖"
    ];
    return cuteFallbacks[Math.floor(Math.random() * cuteFallbacks.length)];
}

async function handleBotChat(ctx) {
    if (!shouldTriggerBotAI(ctx)) return false;

    const { event, api, reply, getUserName, prefix } = ctx;

    // 1a. Yêu cầu mở video nhanh → gọi thẳng ytb.sendVideoItem để tải & gửi video MP4 thật
    const videoReq = extractVideoRequest(event.body);
    if (videoReq && videoReq.hasIntent) {
        if (!videoReq.query) {
            await reply(`🎬 Bạn muốn bot tìm video gì nè? Nhắn "botgay mở video <tên video>" hoặc ${prefix}ytb <tên video> nha!`);
            return true;
        }
        try {
            const list = await searchYouTube(videoReq.query, 1);
            if (!list.length) {
                await reply(`❌ Không tìm thấy video nào với từ khóa: ${videoReq.query}`);
                return true;
            }
            const ytbCmd = ctx.bot?.commands?.get("ytb");
            if (typeof ytbCmd?.sendVideoItem === "function") {
                await ytbCmd.sendVideoItem(ctx, list[0]);
            } else {
                const { sendVideoItem } = require("../commands/general/ytb");
                await sendVideoItem(ctx, list[0]);
            }
        } catch (err) {
            await reply(`❌ Lỗi tìm video: ${err.message}`);
        }
        return true;
    }

    // 1b. Yêu cầu mở nhạc nhanh → gọi thẳng sing.sendAudioItem để tải & gửi âm thanh thật
    const musicReq = extractMusicRequest(event.body);
    if (musicReq && musicReq.hasIntent) {
        if (!musicReq.query) {
            await reply(`🎵 Bạn muốn bot tìm bài gì nè? Nhắn "botgay mở nhạc <tên bài>" hoặc ${prefix}sing <tên bài> nha!`);
            return true;
        }
        try {
            const list = await searchYouTube(musicReq.query, 1);
            if (!list.length) {
                await reply(`❌ Không tìm thấy bài hát nào với từ khóa: ${musicReq.query}`);
                return true;
            }
            const singCmd = ctx.bot?.commands?.get("sing");
            if (typeof singCmd?.sendAudioItem === "function") {
                await singCmd.sendAudioItem(ctx, list[0]);
            } else {
                const { sendAudioItem } = require("../commands/general/sing");
                await sendAudioItem(ctx, list[0]);
            }
        } catch (err) {
            await reply(`❌ Lỗi tìm nhạc: ${err.message}`);
        }
        return true;
    }

    // 2. Trò chuyện AI
    api.sendTypingIndicator?.(event.threadID, { isGroup: Boolean(event.isGroup), isTyping: true }).catch(() => {});
    const userName = await getUserName(event.senderID);
    let replyContext = null;
    if (event.messageReply && typeof event.messageReply.body === "string" && event.messageReply.body.trim()) {
        const isBotReply = Boolean(ctx.isReplyToBot);
        const replySenderName = (!isBotReply && event.messageReply.senderID)
            ? await getUserName(event.messageReply.senderID).catch(() => "người khác")
            : null;
        replyContext = {
            body: event.messageReply.body,
            isBot: isBotReply,
            senderName: replySenderName
        };
    }
    const replyText = await generateBotReply(event.body, event.threadID, userName, event.senderID, replyContext);

    try {
        await reply(replyText);
        logBot("BOT AI", `Đã trả lời ${userName}: "${replyText.slice(0, 40)}"`, ANSI.magenta);
        return true;
    } catch (err) {
        logBot("BOT AI LỖI", err.message, ANSI.red);
        return false;
    }
}

module.exports = {
    shouldTriggerBotAI,
    generateBotReply,
    handleBotChat,
    extractMusicRequest,
    extractVideoRequest,
    BOT_SYSTEM_PROMPT
};
