const fs = require("node:fs");
const path = require("node:path");
const { getDevelopers } = require("../../utils/permissions");
const { extractTargetUserID } = require("../../utils/format");

const devConfigPath = path.join(__dirname, "dev.json");

function saveDevelopers(list) {
    fs.writeFileSync(devConfigPath, JSON.stringify({ DEVELOPERS: Array.from(new Set(list.map(String))) }, null, 2), "utf8");
}

module.exports = {
    name: "dev",
    description: "Quản lý danh sách UID Developer trong bot/commands/Deverloper/dev.json",
    category: "Developer",
    aliases: ["developer", "devs"],
    cooldown: 2,
    permissions: 4, // Developer

    async execute(ctx) {
        const { event, args, reply, getUserName, prefix } = ctx;
        const sub = args[0]?.toLowerCase();
        const devs = getDevelopers();

        if (sub === "term" || sub === "log" || sub === "logs") {
            const termCmd = ctx.bot.commands.get("term");
            if (termCmd) {
                return await termCmd.execute({ ...ctx, args: args.slice(1) });
            }
        }

        if (!sub || sub === "list") {
            const lines = [];
            for (let i = 0; i < devs.length; i++) {
                const name = await getUserName(devs[i]);
                lines.push(`${i + 1}. ${name} (${devs[i]})`);
            }
            return reply(
                `💻 DANH SÁCH DEVELOPER (${devs.length})\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lines.join("\n") || "(Trống)"}\n\n` +
                `💡 Lệnh: ${prefix}dev add <uid|reply> | ${prefix}dev remove <uid|reply>`
            );
        }

        const targetID = extractTargetUserID(event, args.slice(1));
        if (!targetID) return reply("⚠️ Vui lòng reply tin nhắn, tag hoặc nhập UID!");

        if (sub === "add") {
            if (devs.includes(targetID)) return reply(`⚠️ UID ${targetID} đã là Developer rồi!`);
            devs.push(targetID);
            saveDevelopers(devs);
            const name = await getUserName(targetID);
            return reply(`✅ Đã thêm Developer: ${name} (${targetID})`);
        }

        if (sub === "remove" || sub === "rm" || sub === "del") {
            if (!devs.includes(targetID)) return reply(`⚠️ UID ${targetID} không có trong danh sách Developer!`);
            if (devs.length <= 1) return reply("⛔ Không thể gỡ Developer cuối cùng!");
            saveDevelopers(devs.filter((id) => id !== targetID));
            const name = await getUserName(targetID);
            return reply(`✅ Đã gỡ Developer: ${name} (${targetID})`);
        }

        return reply(`⚠️ Cú pháp: ${prefix}dev [list|add|remove]`);
    }
};
