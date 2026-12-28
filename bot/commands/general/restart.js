const { spawn } = require("node:child_process");

module.exports = {
    name: "rs",
    description: "Khởi động lại Bot (Chỉ dành cho ADMIN BOT)",
    category: "Quản trị",
    aliases: ["restart", "reboot"],
    cooldown: 10,
    permissions: 3, // ADMIN BOT

    async execute(ctx) {
        await ctx.reply("🔄 Bot đang tiến hành khởi động lại trong giây lát...");
        setTimeout(() => {
            try {
                const child = spawn(process.argv[0], process.argv.slice(1), {
                    detached: true,
                    stdio: "inherit"
                });
                child.unref();
            } catch {}
            process.exit(0);
        }, 1000);
    }
};
