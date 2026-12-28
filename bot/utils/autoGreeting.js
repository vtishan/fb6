const { getAutoGreetingConfig } = require("./settings");
const { logBot, ANSI } = require("./format");

const greetingCooldowns = new Map();
const COOLDOWN_MS = 8000; // 8 giây giữa các lần tự động chào của 1 người

const GREETING_REPLIES = [
    "👋 Chào {user}! Chúc bạn một ngày thật nhiều niềm vui và may mắn nha! ✨",
    "💖 Hello {user}! Rất vui được gặp bạn hôm nay, bạn có khỏe không nè? 😊",
    "🌸 Xin chào {user}! Chúc bạn có những giây phút trò chuyện tuyệt vời nha! 🍀",
    "✨ Halu {user}! Hôm nay có chuyện gì vui không, kể nghe với nào! 🥰",
    "👋 Hi {user}! Chúc bạn một ngày làm việc và học tập tràn đầy năng lượng nha! 🌟",
    "🎉 Chào {user}! Rất vui vì có bạn ở đây, chúc bạn luôn vui vẻ nhé! 🌷",
    "🍀 Hế lô {user}! Đừng quên mỉm cười và giữ gìn sức khỏe thật tốt nha! 💖",
    "☕ Chào {user}! Chúc bạn có một ngày mới tràn ngập điều ngọt ngào và tích cực! 🌤️"
];

const ALLOWED_SUFFIX_WORDS = new Set([
    "bot", "annie", "mọi", "người", "moi", "nguoi", "mn", "mng", "cả", "nhà", "ca", "nha",
    "all", "everyone", "team", "ae", "anh", "em", "cậu", "cau", "bạn", "ban",
    "ad", "admin", "bác", "bac", "chị", "chi", "group", "nhóm", "nhom", "box",
    "ạ", "a", "nha", "nhé", "nhe", "nhó", "nho", "nghen", "nè", "ne", "ha", "nhen",
    "ơi", "oi", "yêu", "yeu", "nhá"
]);

function cleanGreetingText(content) {
    if (!content) return "";
    return content
        .toLowerCase()
        .replace(/[^\p{L}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function isGreeting(content) {
    if (!content) return false;
    const trimmed = content.trim();
    if (/^[!/.?#$]/.test(trimmed)) return false;

    const clean = cleanGreetingText(trimmed);
    if (!clean || clean.length > 35) return false;

    const specialPatterns = [
        /^(chúc|chuc|chào|chao)\s+(buổi|buoi)?\s*(sáng|trưa|chiều|tối|sang|trua|chieu|toi)(\s+(vui vẻ|ạ|nha|nhé|nè|bot|mn|cả nhà))?$/i,
        /^(good\s+(morning|afternoon|evening|night|day))(\s+(all|everyone|bot|mn|team))?$/i
    ];
    if (specialPatterns.some((p) => p.test(clean))) return true;

    const greetingPrefixRegex = /^(hi+|hello+|helo+|hey+|hai+|alo+|hola+|hế\s*lô|hê\s*lô|hé\s*nhô|hí+|chao\s*xìn|chào+|xin\s*chào+|chao+|xin\s*chao+)(\s+|$)/i;
    const match = clean.match(greetingPrefixRegex);
    if (!match) return false;

    const remainder = clean.slice(match[0].length).trim();
    if (!remainder) return true;

    const words = remainder.split(/\s+/);
    if (words.length > 4) return false;
    return words.every((word) => ALLOWED_SUFFIX_WORDS.has(word));
}

async function handleAutoGreeting(ctx) {
    const { event, reply, getUserName } = ctx;
    if (!event.body || !getAutoGreetingConfig(event.threadID)) return false;
    if (!isGreeting(event.body)) return false;

    const userID = String(event.senderID);
    const now = Date.now();
    const lastGreet = greetingCooldowns.get(userID) || 0;
    if (now - lastGreet < COOLDOWN_MS) return false;

    greetingCooldowns.set(userID, now);
    setTimeout(() => {
        if (greetingCooldowns.get(userID) === now) greetingCooldowns.delete(userID);
    }, COOLDOWN_MS);

    const userName = await getUserName(userID);
    const template = GREETING_REPLIES[Math.floor(Math.random() * GREETING_REPLIES.length)];
    const replyText = template.replace(/{user}/g, userName);

    try {
        await reply(replyText);
        logBot("AUTO CHÀO", `Đã chào lại ${userName} tại ${event.threadID}`, ANSI.green);
        return true;
    } catch (err) {
        logBot("AUTO CHÀO LỖI", err.message, ANSI.red);
        return false;
    }
}

module.exports = {
    isGreeting,
    handleAutoGreeting,
    GREETING_REPLIES
};
