const { exec } = require("node:child_process");

module.exports = {
    name: "shell",
    description: "Chạy lệnh terminal từ xa trên máy chủ bot — Chỉ Developer",
    category: "Developer",
    aliases: ["sh", "terminal"],
    cooldown: 2,
    permissions: 4, // Developer

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const command = args.join(" ").trim();
        if (!command) return reply(`⚠️ Cú pháp: ${prefix}shell <lệnh terminal>`);

        exec(command, { timeout: 15000, maxBuffer: 5 * 1024 * 1024 }, (err, stdout, stderr) => {
            const out = [stdout, stderr, err && !stderr ? err.message : ""].filter(Boolean).join("\n").trim() || "(không có output)";
            const clipped = out.length > 1800 ? `${out.slice(0, 1800)}\n… (đã cắt bớt)` : out;
            reply(`💻 $ ${command}\n━━━━━━━━━━━━━━\n${clipped}`).catch(() => {});
        });
    }
};
