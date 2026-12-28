const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..", "..", "..");
const MAX_OUT = 1800;

function safeResolve(relPath) {
    const cleaned = String(relPath || ".").trim();
    const resolved = path.resolve(ROOT_DIR, cleaned);
    if (!resolved.startsWith(ROOT_DIR)) {
        throw new Error("Không được truy cập tệp ngoài thư mục dự án!");
    }
    return resolved;
}

function clip(text, max = MAX_OUT) {
    const s = String(text || "");
    return s.length > max ? `${s.slice(0, max)}\n… (đã cắt bớt, tổng ${s.length} ký tự)` : s;
}

module.exports = {
    name: "file",
    description: "Truy cập, đọc, tạo, sửa, xóa tệp trong thư mục dự án — Chỉ Developer",
    category: "Developer",
    aliases: ["fs", "tep"],
    cooldown: 1,
    permissions: 4, // Developer

    async execute(ctx) {
        const { args, event, reply, prefix } = ctx;
        const action = args[0]?.toLowerCase();
        const rawBody = String(event.body || "");

        if (!action || action === "help") {
            return reply(
                `📁 QUẢN LÝ TỆP (DEVELOPER)\n` +
                `━━━━━━━━━━━━━━\n` +
                `• ${prefix}file ls [đường_dẫn]\n` +
                `• ${prefix}file read <tệp> [từ_dòng] [đến_dòng]\n` +
                `• ${prefix}file write <tệp>\\n<nội_dung>\n` +
                `• ${prefix}file append <tệp>\\n<nội_dung>\n` +
                `• ${prefix}file replace <tệp>\\n<<<OLD>>>\\n<cũ>\\n<<<NEW>>>\\n<mới>\n` +
                `• ${prefix}file del <tệp>`
            );
        }

        try {
            if (action === "ls" || action === "dir" || action === "list") {
                const target = safeResolve(args[1] || ".");
                if (!fs.existsSync(target)) return reply(`❌ Không tồn tại: ${args[1] || "."}`);
                const entries = fs.readdirSync(target, { withFileTypes: true })
                    .filter((e) => e.name !== "node_modules")
                    .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
                const lines = entries.slice(0, 60).map((e) => `${e.isDirectory() ? "📂" : "📄"} ${e.name}`);
                return reply(`📁 ${path.relative(ROOT_DIR, target) || "."} (${entries.length} mục)\n━━━━━━━━━━━━━━\n${lines.join("\n") || "(trống)"}`);
            }

            if (action === "read" || action === "cat" || action === "view") {
                if (!args[1]) return reply(`⚠️ Cú pháp: ${prefix}file read <đường_dẫn> [từ_dòng] [đến_dòng]`);
                const target = safeResolve(args[1]);
                if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
                    return reply(`❌ Không phải tệp hợp lệ: ${args[1]}`);
                }
                const allLines = fs.readFileSync(target, "utf8").split(/\r?\n/);
                const start = Math.max(1, parseInt(args[2], 10) || 1);
                const end = Math.min(allLines.length, parseInt(args[3], 10) || Math.min(allLines.length, start + 59));
                const slice = allLines.slice(start - 1, end).map((l, i) => `${start + i}: ${l}`).join("\n");
                return reply(`📄 ${args[1]} (dòng ${start}-${end}/${allLines.length})\n━━━━━━━━━━━━━━\n${clip(slice)}`);
            }

            if (action === "write" || action === "save" || action === "append") {
                const firstNl = rawBody.indexOf("\n");
                if (!args[1] || firstNl === -1) {
                    return reply(`⚠️ Cú pháp:\n${prefix}file ${action} <đường_dẫn>\n<nội dung>`);
                }
                const target = safeResolve(args[1]);
                const content = rawBody.slice(firstNl + 1);
                fs.mkdirSync(path.dirname(target), { recursive: true });
                if (action === "append") fs.appendFileSync(target, content, "utf8");
                else fs.writeFileSync(target, content, "utf8");
                return reply(`✅ Đã ${action === "append" ? "ghi thêm vào" : "lưu"} tệp: ${args[1]} (${Buffer.byteLength(content)} bytes)`);
            }

            if (action === "replace" || action === "edit") {
                if (!args[1]) return reply(`⚠️ Cú pháp:\n${prefix}file replace <tệp>\n<<<OLD>>>\n<đoạn cũ>\n<<<NEW>>>\n<đoạn mới>`);
                const target = safeResolve(args[1]);
                if (!fs.existsSync(target)) return reply(`❌ Không tìm thấy tệp: ${args[1]}`);
                const match = rawBody.match(/<<<OLD>>>\r?\n([\s\S]*?)\r?\n<<<NEW>>>\r?\n([\s\S]*)$/);
                if (!match) return reply("⚠️ Thiếu khối <<<OLD>>> ... <<<NEW>>> ...");
                const [, oldText, newText] = match;
                const current = fs.readFileSync(target, "utf8");
                if (!current.includes(oldText)) return reply("❌ Không tìm thấy đoạn <<<OLD>>> trong tệp!");
                fs.writeFileSync(target, current.replace(oldText, newText), "utf8");
                return reply(`✅ Đã sửa thành công tệp: ${args[1]}`);
            }

            if (action === "del" || action === "rm" || action === "delete") {
                if (!args[1]) return reply(`⚠️ Cú pháp: ${prefix}file del <đường_dẫn>`);
                const target = safeResolve(args[1]);
                if (!fs.existsSync(target)) return reply(`❌ Không tìm thấy: ${args[1]}`);
                if (target === ROOT_DIR) return reply("⛔ Không thể xóa thư mục gốc dự án!");
                fs.rmSync(target, { recursive: true, force: false });
                return reply(`🗑️ Đã xóa: ${args[1]}`);
            }

            return reply(`⚠️ Thao tác không hợp lệ! Gõ ${prefix}file để xem hướng dẫn.`);
        } catch (err) {
            return reply(`❌ Lỗi tệp: ${err.message}`);
        }
    }
};
