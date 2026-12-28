module.exports = {
    name: "server",
    description: "Xem danh sách các nhóm Messenger bot đang tham gia và điều khiển rời nhóm",
    category: "Quản trị",
    aliases: ["sever", "guilds", "groups", "box"],
    cooldown: 3,
    permissions: 3, // ADMIN BOT

    async execute(ctx) {
        const { api, args, reply, botID, prefix } = ctx;
        const action = args[0]?.toLowerCase();

        let threads = [];
        try {
            const list = await api.getThreadList({ limit: 30, isGroup: true });
            threads = Array.isArray(list) ? list : [];
        } catch (err) {
            return reply(`❌ Không thể lấy danh sách nhóm: ${err.message}`);
        }

        if (!action || action === "list") {
            if (!threads.length) return reply("🍃 Hiện bot chưa tham gia nhóm nào (hoặc danh sách trống).");
            const display = threads.slice(0, 20);
            const lines = display.map((t, idx) => {
                const name = t.threadName || t.name || "Nhóm không tên";
                const id = t.threadID || t.id;
                const count = t.participantIDs?.length ?? t.memberCount ?? "?";
                return `${idx + 1}. ${name}\n   • ID: ${id} | 👥 Thành viên: ${count}`;
            });
            return reply(
                `🌐 DANH SÁCH NHÓM BOT ĐANG THAM GIA (${threads.length})\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lines.join("\n\n")}\n\n` +
                `💡 Dùng ${prefix}server out <stt hoặc threadID> để bot rời nhóm.`
            );
        }

        if (action === "out" || action === "leave") {
            const query = args[1]?.trim();
            if (!query) {
                return reply(`⚠️ Vui lòng nhập STT hoặc ID nhóm cần rời!\nVí dụ: ${prefix}server out 1`);
            }

            let target = null;
            const index = parseInt(query, 10);
            if (!Number.isNaN(index) && index >= 1 && index <= threads.length && String(index) === query) {
                target = threads[index - 1];
            } else {
                target = threads.find((t) => String(t.threadID || t.id) === query);
            }

            const targetID = target ? (target.threadID || target.id) : (/^\d+$/.test(query) ? query : null);
            if (!targetID) {
                return reply(`❌ Không tìm thấy nhóm nào khớp với: ${query}`);
            }

            const name = target?.threadName || target?.name || targetID;
            try {
                await api.removeUserFromGroup(botID, targetID);
                return reply(`✅ Bot đã rời khỏi nhóm ${name} (${targetID}) thành công!`);
            } catch (err) {
                return reply(`❌ Lỗi khi rời nhóm ${name}: ${err.message}`);
            }
        }

        return reply(`⚠️ Cú pháp: ${prefix}server list hoặc ${prefix}server out <stt|id>`);
    }
};
