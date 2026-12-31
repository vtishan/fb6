module.exports = {
    name: "ggdich",
    description: "Dịch văn bản bằng Google Dịch (mặc định sang tiếng Việt)",
    category: "Tiện ích",
    aliases: ["dich", "trans", "translate"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, prefix } = ctx;
        let lang = "vi";
        let text = args.join(" ").trim();

        // Hỗ trợ cú pháp: !ggdich en xin chào
        if (args.length >= 2 && /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0])) {
            lang = args[0].toLowerCase();
            text = args.slice(1).join(" ").trim();
        } else if (!text && event.messageReply?.body) {
            text = String(event.messageReply.body).trim();
        }

        if (!text) {
            return reply(`⚠️ Cú pháp: ${prefix}ggdich [mã ngôn ngữ] <văn bản>\nVí dụ: ${prefix}ggdich en Chào bạn\nHoặc reply tin nhắn cần dịch kèm ${prefix}ggdich`);
        }

        try {
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(text)}`;
            const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const translated = (data?.[0] || []).map((part) => part?.[0] || "").join("").trim();
            const detected = data?.[2] || "auto";
            if (!translated) throw new Error("Không có kết quả dịch.");
            return reply(
                `🌐 GOOGLE DỊCH (${detected} → ${lang})\n` +
                `━━━━━━━━━━━━━━\n` +
                `${translated}`
            );
        } catch (err) {
            return reply(`❌ Lỗi dịch văn bản: ${err.message}`);
        }
    }
};
