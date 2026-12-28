const util = require("node:util");

module.exports = {
    name: "eval",
    description: "Thực thi nhanh mã JavaScript để debug nóng — Chỉ Developer",
    category: "Developer",
    aliases: ["js", "runjs"],
    cooldown: 1,
    permissions: 4, // Developer

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const code = args.join(" ").trim();
        if (!code) return reply(`⚠️ Cú pháp: ${prefix}eval <code JS>`);

        try {
            const fn = new Function("ctx", "api", "bot", "event", `return (async () => { return (${code}); })()`);
            let result;
            try {
                result = await fn(ctx, ctx.api, ctx.bot, ctx.event);
            } catch (e) {
                if (e instanceof SyntaxError) {
                    const blockFn = new Function("ctx", "api", "bot", "event", `return (async () => { ${code} })()`);
                    result = await blockFn(ctx, ctx.api, ctx.bot, ctx.event);
                } else {
                    throw e;
                }
            }
            const formatted = typeof result === "string" ? result : util.inspect(result, { depth: 2, colors: false });
            const clipped = formatted.length > 1800 ? `${formatted.slice(0, 1800)}\n… (đã cắt bớt)` : formatted;
            return reply(`⚡ EVAL OK\n━━━━━━━━━━━━━━\n${clipped}`);
        } catch (err) {
            return reply(`❌ EVAL ERROR\n━━━━━━━━━━━━━━\n${err.stack || err.message}`);
        }
    }
};
