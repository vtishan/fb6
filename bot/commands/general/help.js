const { getPrefix } = require("../../utils/settings");
const { ROLE_NAMES } = require("../../utils/permissions");

module.exports = {
    name: "help",
    description: "Hiển thị danh sách tất cả các lệnh của bot",
    category: "Tiện ích",
    aliases: ["menu"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, bot, reply } = ctx;
        const prefix = getPrefix(event.threadID);
        const query = args[0]?.toLowerCase();

        if (query) {
            const actualName = bot.aliases.get(query) || query;
            const cmd = bot.commands.get(actualName);
            if (!cmd) {
                return reply(`❌ Không tìm thấy lệnh "${query}"! Gõ ${prefix}help để xem tất cả lệnh.`);
            }
            const permText = ROLE_NAMES[cmd.permissions || 0] || "Mọi người";
            const aliases = cmd.aliases?.length ? cmd.aliases.join(", ") : "Không có";
            const usageLines = Array.isArray(cmd.usage)
                ? cmd.usage.map((u) => `  • ${u.replaceAll("{prefix}", prefix)}`).join("\n")
                : (typeof cmd.usage === "string" && cmd.usage.trim()
                    ? `  • ${cmd.usage.replaceAll("{prefix}", prefix)}`
                    : `  • ${cmd.noPrefix ? `${cmd.name} (không cần prefix) hoặc ` : ""}${prefix}${cmd.name}`);
            return reply(
                `📖 CHI TIẾT LỆNH: ${cmd.name.toUpperCase()}\n` +
                `━━━━━━━━━━━━━━\n` +
                `📝 Mô tả: ${cmd.description || "Không có mô tả"}\n` +
                `🏷️ Danh mục: ${cmd.category || "Chung"}\n` +
                `⏳ Cooldown: ${cmd.cooldown || 1}s\n` +
                `🔒 Quyền hạn: ${permText}\n` +
                `🔤 Tên gọi khác: ${aliases}\n` +
                `💡 Cách dùng:\n${usageLines}`
            );
        }

        const categories = {
            "Developer": [],
            "Quản trị": [],
            "Hệ thống": [],
            "Tiện ích": [],
            "Nhạc": [],
            "Phương tiện": [],
            "Trò chơi": [],
            "Tương tác": []
        };

        for (const cmd of bot.commands.values()) {
            const cat = cmd.category || "Tiện ích";
            if (!categories[cat]) categories[cat] = [];
            if (!categories[cat].some((c) => c.name === cmd.name)) {
                categories[cat].push(cmd);
            }
        }

        const icons = {
            "Developer": "💻",
            "Quản trị": "👑",
            "Hệ thống": "⚙️",
            "Tiện ích": "🛠️",
            "Nhạc": "🎵",
            "Phương tiện": "🎬",
            "Trò chơi": "🎮",
            "Tương tác": "💞"
        };

        const sections = [];
        for (const [cat, list] of Object.entries(categories)) {
            if (!list.length) continue;
            const icon = icons[cat] || "📌";
            const names = list.map((c) => c.name).sort().join(", ");
            sections.push(`${icon} ${cat} (${list.length}):\n  ${names}`);
        }

        return reply(
            `✨ DANH SÁCH LỆNH BOT MESSENGER ✨\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Tiền tố hiện tại: ${prefix}\n` +
            `• Gõ ${prefix}help <tên lệnh> để xem chi tiết.\n\n` +
            `${sections.join("\n\n")}\n\n` +
            `📦 Tổng cộng: ${bot.commands.size} lệnh`
        );
    }
};
