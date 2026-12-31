module.exports = {
    name: "tile",
    description: "Đo tỉ lệ phần trăm vui cho bất kỳ điều gì",
    category: "Tiện ích",
    aliases: ["tl", "rate"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const topic = args.join(" ").trim();
        if (!topic) return reply(`⚠️ Ví dụ: ${prefix}tile tao đẹp trai`);
        const pct = Math.floor(Math.random() * 101);
        const filled = Math.round(pct / 10);
        const bar = `${"█".repeat(filled)}${"░".repeat(10 - filled)}`;
        return reply(`📊 Tỉ lệ "${topic}":\n[${bar}] ${pct}%`);
    }
};
