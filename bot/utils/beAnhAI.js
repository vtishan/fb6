const { getBeAnhConfig, getConfig } = require("./settings");
const { searchYouTube } = require("./youtube");
const { logBot, ANSI } = require("./format");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const PRIMARY_MODEL = "qwen/qwen3.8-27b";
const FALLBACK_MODEL = "openai/gpt-oss-120b";

const BOT_SYSTEM_PROMPT = `Bạn là Bot (tên bot là An Thuyên / Annie) - một trợ lý bot Messenger thông minh, nhanh nhẹn, vui tính và cực kỳ thân thiện.
- Xưng hô: "Bot" hoặc "mình" / "em", gọi đối phương là "bạn", "cậu" hoặc "anh/chị" tùy ngữ cảnh. Tuyệt đối KHÔNG xưng là "Ánh" hay "bé Ánh".
- Phong cách trò chuyện:
  + CỰC KỲ NGẮN GỌN: Chỉ trả lời 1 đến tối đa 2 câu ngắn (khoảng 5 - 25 từ), súc tích, dí dỏm, không dài dòng triết lý.
  + ĐƯỢC PHÉP dùng teencode / từ viết tắt tự nhiên của giới trẻ Facebook/Messenger (vd: ko, k, đc, wa, rùi, vs, ng, j, nè, nha, á, hihi, oki, vại...).
  + Tuyệt đối KHÔNG trả lời dài dòng kiểu văn mẫu AI, không bao giờ nhận mình là mô hình ngôn ngữ lớn hay AI của OpenAI/Groq!
  + Bạn có thể hỗ trợ tìm nhạc, tìm video, giải đáp thắc mắc, trò chuyện vui vẻ.
- ĐẶC BIỆT: Nếu có ai chửi bới, xúc phạm, toxic hay nói bậy với bạn, bạn KHÔNG việc gì phải nhịn! Hãy đanh đá chửi lại, xéo xắt sâu cay cực gắt nhưng ngắn gọn dí dỏm, chửi thẳng mặt, không xin lỗi và không nhận lỗi khi bị chửi!`;

const channelMemory = new Map();
const MAX_MEMORY_LENGTH = 6;

function extractMusicRequest(text) {
    if (!text) return null;
    const clean = String(text).trim();
    const musicRegex = /^(?:(?:bảo\s+)?(?:bot\s+ơi|ơi\s+bot|bot)\s+)?(?:mở|bật|phát|hát|play)\s*(?:nhạc|bài\s+hát|bài)?\s*(?:cho\s+(?:tớ|mình|em|anh|chị|nghe))?\s*(?:là|tên)?\s*(.*)$/i;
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

    // 3. Có từ gọi "bot"
    const botRegex = /(^|[^\p{L}])bot($|[^\p{L}])/ui;
    if (botRegex.test(content)) return true;

    // 4. Ý định mở nhạc trực tiếp
    const musicIntent = extractMusicRequest(content);
    if (musicIntent && musicIntent.hasIntent) return true;

    return false;
}

async function generateBotReply(userMessage, threadID, userName) {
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

    const key = String(threadID);
    let history = channelMemory.get(key) || [];
    history.push({ role: "user", content: `[${userName}]: ${String(userMessage).trim() || "Bot ơi!"}` });
    if (history.length > MAX_MEMORY_LENGTH) history = history.slice(-MAX_MEMORY_LENGTH);

    const messages = [{ role: "system", content: BOT_SYSTEM_PROMPT }, ...history];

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
            channelMemory.set(key, history);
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

    // 1. Yêu cầu mở nhạc nhanh
    const musicReq = extractMusicRequest(event.body);
    if (musicReq && musicReq.hasIntent) {
        if (!musicReq.query) {
            await reply(`🎵 Bạn muốn bot tìm bài gì nè? Nhắn "bot mở nhạc <tên bài>" hoặc ${prefix}sing <tên bài> nha!`);
            return true;
        }
        try {
            const list = await searchYouTube(musicReq.query, 1);
            if (!list.length) {
                await reply(`❌ Không tìm thấy bài hát nào với từ khóa: ${musicReq.query}`);
                return true;
            }
            const song = list[0];
            await reply(
                `🎶 BÀI HÁT CHO BẠN\n` +
                `━━━━━━━━━━━━━━\n` +
                `🎵 ${song.title}\n` +
                `👤 Kênh: ${song.channel}\n` +
                `⏱️ Thời lượng: ${song.duration}\n` +
                `🔗 Link nghe: ${song.url}`
            );
        } catch (err) {
            await reply(`❌ Lỗi tìm nhạc: ${err.message}`);
        }
        return true;
    }

    // 2. Trò chuyện AI
    api.sendTypingIndicator?.(event.threadID, { isGroup: Boolean(event.isGroup), isTyping: true }).catch(() => {});
    const userName = await getUserName(event.senderID);
    const replyText = await generateBotReply(event.body, event.threadID, userName);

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
    BOT_SYSTEM_PROMPT
};
