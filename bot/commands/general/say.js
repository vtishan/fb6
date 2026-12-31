const fs = require("node:fs");
const path = require("node:path");

module.exports = {
    name: "say",
    description: "Chuyển văn bản thành giọng nói tiếng Việt (voice clip)",
    category: "Tiện ích",
    aliases: ["tts", "noi"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { event, args, reply, replyFile, prefix } = ctx;
        const text = args.join(" ").trim() || (event.messageReply?.body ? String(event.messageReply.body).trim() : "");
        if (!text) return reply(`⚠️ Ví dụ: ${prefix}say Xin chào cả nhà`);
        const clipped = text.slice(0, 200);

        let tempPath = null;
        try {
            const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clipped)}&tl=vi&client=tw-ob`;
            const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const buf = Buffer.from(await res.arrayBuffer());
            const tempDir = path.join(__dirname, "..", "..", "temp");
            fs.mkdirSync(tempDir, { recursive: true });
            tempPath = path.join(tempDir, `tts_${Date.now()}.mp3`);
            fs.writeFileSync(tempPath, buf);
            return await replyFile(tempPath, "", { mimeType: "audio/mpeg", filename: "voice.mp3" });
        } catch (err) {
            return reply(`❌ Không tạo được giọng nói: ${err.message}`);
        } finally {
            if (tempPath && fs.existsSync(tempPath)) {
                try { fs.unlinkSync(tempPath); } catch {}
            }
        }
    }
};
