const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const COMMANDS_DIR = path.resolve(__dirname, "..");

function findCommandFile(nameOrFile) {
    const clean = String(nameOrFile || "").trim().toLowerCase().replace(/\.js$/, "");
    let found = null;
    const walk = (dir) => {
        if (!fs.existsSync(dir) || found) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith(".js")) {
                if (path.basename(entry.name, ".js").toLowerCase() === clean) {
                    found = full;
                    return;
                }
                try {
                    const mod = require(full);
                    if (String(mod?.name || "").toLowerCase() === clean) {
                        found = full;
                        return;
                    }
                } catch {}
            }
        }
    };
    walk(COMMANDS_DIR);
    return found;
}

module.exports = {
    name: "cmd",
    description: "Xem, chỉnh sửa code, tạo mới, xóa và reload lệnh trực tiếp — Chỉ Developer",
    category: "Developer",
    aliases: ["command", "editcmd"],
    cooldown: 1,
    permissions: 4, // Developer

    async execute(ctx) {
        const { args, event, bot, reply, prefix } = ctx;
        const action = args[0]?.toLowerCase();
        const rawBody = String(event.body || "");

        if (!action || action === "help") {
            return reply(
                `🛠️ QUẢN LÝ LỆNH (DEVELOPER)\n` +
                `━━━━━━━━━━━━━━\n` +
                `• ${prefix}cmd list — danh sách lệnh\n` +
                `• ${prefix}cmd info <tên_lệnh>\n` +
                `• ${prefix}cmd read <tên_lệnh> [từ_dòng] [đến_dòng]\n` +
                `• ${prefix}cmd edit <tên_lệnh>\\n<code_mới> (tự check cú pháp + reload)\n` +
                `• ${prefix}cmd create <danh_mục>/<tên.js>\\n<code>\n` +
                `• ${prefix}cmd del <tên_lệnh>\n` +
                `• ${prefix}cmd reload`
            );
        }

        if (action === "reload") {
            const res = bot.reloadCommands();
            return reply(`✅ Đã reload ${res.loadedCount} lệnh.${res.errors.length ? `\n⚠️ Lỗi:\n${res.errors.slice(0, 5).join("\n")}` : ""}`);
        }

        if (action === "list") {
            const byCat = {};
            for (const c of bot.commands.values()) {
                const cat = c.category || "Khác";
                (byCat[cat] ??= []).push(c.name);
            }
            const lines = Object.entries(byCat).map(([cat, names]) => `• ${cat} (${names.length}): ${names.sort().join(", ")}`);
            return reply(`📦 DANH SÁCH LỆNH (${bot.commands.size})\n━━━━━━━━━━━━━━\n${lines.join("\n")}`);
        }

        if (action === "info") {
            const file = findCommandFile(args[1]);
            if (!file) return reply(`❌ Không tìm thấy lệnh: ${args[1]}`);
            const rel = path.relative(path.resolve(COMMANDS_DIR, ".."), file);
            const mod = bot.commands.get(String(args[1]).toLowerCase()) || {};
            return reply(
                `🔍 INFO LỆNH: ${mod.name || args[1]}\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Tệp: bot/${rel.replace(/\\/g, "/")}\n` +
                `• Danh mục: ${mod.category || "—"}\n` +
                `• Quyền: ${mod.permissions ?? 0}\n` +
                `• Cooldown: ${mod.cooldown ?? 1}s\n` +
                `• Aliases: ${mod.aliases?.join(", ") || "Không có"}`
            );
        }

        if (action === "read" || action === "code" || action === "view") {
            const file = findCommandFile(args[1]);
            if (!file) return reply(`❌ Không tìm thấy lệnh: ${args[1]}`);
            const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
            const start = Math.max(1, parseInt(args[2], 10) || 1);
            const end = Math.min(lines.length, parseInt(args[3], 10) || Math.min(lines.length, start + 55));
            const out = lines.slice(start - 1, end).map((l, i) => `${start + i}: ${l}`).join("\n");
            const trimmed = out.length > 1800 ? `${out.slice(0, 1800)}\n… (còn tiếp)` : out;
            return reply(`📄 ${path.basename(file)} (${start}-${end}/${lines.length})\n━━━━━━━━━━━━━━\n${trimmed}`);
        }

        if (action === "edit" || action === "create") {
            const nl = rawBody.indexOf("\n");
            if (!args[1] || nl === -1) {
                return reply(`⚠️ Cú pháp:\n${prefix}cmd ${action} <tên>\n<code JS mới>`);
            }
            const code = rawBody.slice(nl + 1);
            // Kiểm tra cú pháp JS trước khi ghi để không làm sập bot
            try {
                new vm.Script(code, { filename: args[1] });
            } catch (err) {
                return reply(`❌ Code lỗi cú pháp (chưa lưu):\n${err.message}`);
            }

            let targetFile;
            if (action === "create") {
                const rel = args[1].endsWith(".js") ? args[1] : `${args[1]}.js`;
                targetFile = path.resolve(COMMANDS_DIR, rel);
                if (!targetFile.startsWith(COMMANDS_DIR)) return reply("⛔ Đường dẫn phải nằm trong bot/commands/!");
                fs.mkdirSync(path.dirname(targetFile), { recursive: true });
            } else {
                targetFile = findCommandFile(args[1]);
                if (!targetFile) return reply(`❌ Không tìm thấy lệnh: ${args[1]}`);
            }

            fs.writeFileSync(targetFile, code, "utf8");
            const res = bot.reloadCommands();
            return reply(`✅ Đã ${action === "create" ? "tạo" : "cập nhật"} ${path.basename(targetFile)} và reload (${res.loadedCount} lệnh).`);
        }

        if (action === "del" || action === "delete" || action === "rm") {
            const file = findCommandFile(args[1]);
            if (!file) return reply(`❌ Không tìm thấy lệnh: ${args[1]}`);
            if (path.basename(file) === "cmd.js") return reply("⛔ Không thể tự xóa chính lệnh cmd!");
            fs.unlinkSync(file);
            const res = bot.reloadCommands();
            return reply(`🗑️ Đã xóa ${path.basename(file)} và reload (còn ${res.loadedCount} lệnh).`);
        }

        return reply(`⚠️ Thao tác không hợp lệ! Gõ ${prefix}cmd để xem hướng dẫn.`);
    }
};
