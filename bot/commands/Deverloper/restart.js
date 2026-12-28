module.exports = {
    name: "rs",
    description: "Khởi động lại Bot (Chỉ dành cho Developer)",
    category: "Developer",
    aliases: ["restart", "reboot"],
    cooldown: 10,
    permissions: 4, // Developer theo UID trong bot/commands/Deverloper/dev.json

    async execute(ctx) {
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
