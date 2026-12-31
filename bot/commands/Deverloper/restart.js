const fs = require("node:fs");
const path = require("node:path");

const LAST_RS_PATH = path.join(__dirname, "..", "..", "data", "last_restart.json");

function readLastRestart() {
    try {
        if (fs.existsSync(LAST_RS_PATH)) {
            return JSON.parse(fs.readFileSync(LAST_RS_PATH, "utf8")) || {};
        }
    } catch {}
    return {};
}

function saveLastRestart(messageID, timestamp) {
    try {
        fs.mkdirSync(path.dirname(LAST_RS_PATH), { recursive: true });
        fs.writeFileSync(LAST_RS_PATH, JSON.stringify({
            messageID: messageID ? String(messageID) : null,
            timestamp: timestamp ? Number(timestamp) : null,
            at: Date.now()
        }, null, 2), "utf8");
    } catch {}
}

module.exports = {
    name: "rs",
    description: "Khởi động lại Bot (Chỉ dành cho Developer)",
    category: "Developer",
    aliases: ["restart", "reboot"],
    cooldown: 10,
    permissions: 4, // Developer theo UID trong bot/commands/Deverloper/dev.json

    async execute(ctx) {
        const msgID = ctx.event?.messageID ? String(ctx.event.messageID) : null;
        const msgTs = ctx.event?.timestamp != null ? Number(ctx.event.timestamp) : null;
        const last = readLastRestart();

        // Chặn vòng lặp restart nếu Facebook/Lightspeed phát lại đúng tin nhắn !rs cũ
        if (msgID && last.messageID && msgID === String(last.messageID)) {
            return;
        }
        if (msgTs && ctx.bot?.startedAt && msgTs < ctx.bot.startedAt - 2000) {
            return;
        }

        saveLastRestart(msgID, msgTs);
        await ctx.reply("🔄 Bot đang tiến hành khởi động lại trong giây lát…");
        setTimeout(() => {
            if (typeof ctx.bot?.onRestart === "function") {
                ctx.bot.onRestart();
            } else {
                process.exit(42);
            }
        }, 600);
    }
};
