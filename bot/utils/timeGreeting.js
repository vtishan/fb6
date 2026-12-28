const { getTimeGreetingConfig, getSettings } = require("./settings");
const { getVietnamDateParts, formatDateKey, logBot, ANSI } = require("./format");

const sentGreetingRecords = new Map();

const TIME_GREETINGS = {
    7: {
        timeName: "Buổi Sáng (07:00)",
        title: "🌅 CHÀO BUỔI SÁNG TƯƠI ĐẸP! ☀️",
        message:
            "Chào buổi sáng cả nhà! ☀️ Chúc mọi người một ngày mới tràn ngập niềm vui, may mắn, học tập và làm việc thật hiệu quả nhé! 🍀\n\n" +
            "☕🥪 Đừng quên ăn sáng và nạp năng lượng đầy đủ cho một ngày dài năng động nha!"
    },
    11: {
        timeName: "Buổi Trưa (11:00)",
        title: "☀️ CHÀO BUỔI TRƯA NGHỈ NGƠI! 🍱",
        message:
            "Chào buổi trưa mọi người! 🍱 Một buổi sáng bận rộn đã qua rồi, đến giờ nạp năng lượng và nghỉ trưa rồi cả nhà ơi!\n\n" +
            "🍲 Chúc mọi người có bữa trưa thật ngon miệng và dành thời gian chợp mắt một chút nhé! 🍵✨"
    },
    18: {
        timeName: "Buổi Tối (18:00)",
        title: "🌇 CHÀO BUỔI TỐI ẤM ÁP! 🍲",
        message:
            "Chào buổi tối cả nhà! 🍲 Sau một ngày dài học tập và làm việc vất vả, hãy tạm gác lại mọi âu lo để về nhà tắm rửa và quây quần bên mâm cơm ấm áp nhé!\n\n" +
            "💖 Chúc mọi người có một buổi tối thật vui vẻ, thư giãn và tràn ngập tiếng cười!"
    },
    22: {
        timeName: "Ban Đêm / Chúc Ngủ Ngon (22:00)",
        title: "🌙 CHÚC CẢ NHÀ NGỦ THẬT NGON! 💤",
        message:
            "Đã 22h đêm rồi cả nhà ơi! 😴 Hãy cho đôi mắt và cơ thể được nghỉ ngơi sau một ngày dài nhé.\n\n" +
            "✨ Chúc toàn thể mọi người ngủ thật ngon, có những giấc mơ thật đẹp và thức dậy thật sảng khoái vào ngày mai! 💤💖"
    }
};

function buildTimeGreetingText(hour, threadName = "nhóm chat") {
    const data = TIME_GREETINGS[hour] || TIME_GREETINGS[7];
    return `${data.title}\n━━━━━━━━━━━━━━\n${data.message}\n\n🕒 Khung giờ: ${data.timeName}\n💬 Nhóm: ${threadName}`;
}

async function sendGreetingToThread(api, threadID, hour, threadName = null) {
    if (!threadID || !getTimeGreetingConfig(threadID)) return false;
    try {
        let name = threadName;
        if (!name) {
            const info = await api.getThreadInfo(threadID).catch(() => null);
            name = info?.threadName || info?.name || "nhóm chat";
        }
        const text = buildTimeGreetingText(hour, name);
        await api.sendMessage(text, threadID);
        logBot(`CHÀO ${hour}H`, `Đã gửi lời chào tới nhóm ${name} (${threadID})`, ANSI.magenta);
        return true;
    } catch (err) {
        logBot("CHÀO GIỜ LỖI", `${threadID}: ${err.message}`, ANSI.red);
        return false;
    }
}

async function checkAndSendPeriodicGreetings(bot) {
    const parts = getVietnamDateParts(new Date());
    const currentHour = Number(parts.hour);
    const currentMinute = Number(parts.minute);
    const targetHours = [7, 11, 18, 22];
    if (!targetHours.includes(currentHour) || currentMinute > 10) return;

    const todayKey = formatDateKey(new Date());
    const settings = getSettings();
    const knownThreads = new Set([
        ...Object.keys(settings.threads || {}),
        ...bot.activeThreads
    ]);

    for (const threadID of knownThreads) {
        if (!getTimeGreetingConfig(threadID)) continue;
        const recordKey = `${threadID}_${todayKey}_${currentHour}`;
        if (sentGreetingRecords.has(recordKey)) continue;

        const sent = await sendGreetingToThread(bot.api, threadID, currentHour);
        if (sent) sentGreetingRecords.set(recordKey, true);
    }

    if (sentGreetingRecords.size > 500) sentGreetingRecords.clear();
}

function startTimeGreetingScheduler(bot) {
    const timer = setInterval(() => {
        checkAndSendPeriodicGreetings(bot).catch((err) => {
            logBot("SCHEDULER LỖI", err.message, ANSI.red);
        });
    }, 30 * 1000);
    timer.unref?.();
    return timer;
}

module.exports = {
    TIME_GREETINGS,
    buildTimeGreetingText,
    sendGreetingToThread,
    checkAndSendPeriodicGreetings,
    startTimeGreetingScheduler
};
