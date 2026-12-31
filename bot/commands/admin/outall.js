module.exports = {
    name: "outall",
    description: "Cho Bot rời khỏi tất cả các nhóm khác (chỉ 👑 VUA)",
    category: "Developer",
    aliases: ["leaveall"],
    cooldown: 10,
    permissions: 4, // Chỉ 👑 VUA

    async execute(ctx) {
        const { api, event, botID, reply } = ctx;
        let threads = [];
        try {
            const list = await api.getThreadList({ limit: 50, isGroup: true });
            threads = Array.isArray(list) ? list : (Array.isArray(list?.threads) ? list.threads : []);
        } catch (err) {
            return reply(`❌ Không lấy được danh sách box: ${err.message}`);
        }

        const currentID = String(event.threadID);
        const targets = threads.map((t) => String(t?.threadID || t?.id || "")).filter((id) => id && id !== currentID);
        if (!targets.length) return reply("🍃 Không còn box nào khác để rời.");

        let ok = 0;
        let fail = 0;
        for (const tid of targets) {
            try {
                await api.removeUserFromGroup(String(botID), tid);
                ok++;
                await new Promise((r) => setTimeout(r, 800));
            } catch {
                fail++;
            }
        }
        return reply(`✅ Đã rời ${ok}/${targets.length} box khác${fail ? ` (thất bại: ${fail})` : ""}!`);
    }
};
