module.exports = {
    name: "box",
    description: "Quản lý nhóm Messenger bot đang tham gia (xem, chi tiết, rời nhóm) — Chỉ Developer",
    category: "Developer",
    aliases: ["server", "sever", "guilds", "groups"],
    cooldown: 3,
    permissions: 4, // Developer

    async execute(ctx) {
        const { api, event, args, reply, botID, prefix } = ctx;
        const action = args[0]?.toLowerCase();

        let threads = [];
        try {
            const list = await api.getThreadList({ limit: 30, isGroup: true });
            threads = Array.isArray(list) ? list : (Array.isArray(list?.threads) ? list.threads : []);
        } catch (err) {
            return reply(`❌ Không thể lấy danh sách box: ${err.message}`);
        }

        if (!action || action === "list") {
            if (!threads.length) return reply("🍃 Hiện bot chưa tham gia box nào (hoặc danh sách trống).");
            const display = threads.slice(0, 20);
            const lines = display.map((t, idx) => {
                const name = t.threadName || t.name || "Nhóm không tên";
                const id = t.threadID || t.id;
                const count = t.participantIDs?.length ?? t.memberCount ?? "?";
                return `${idx + 1}. ${name}\n   • ID: ${id} | 👥 Thành viên: ${count}`;
            });
            return reply(
                `🌐 DANH SÁCH BOX BOT ĐANG THAM GIA (${threads.length})\n` +
                `━━━━━━━━━━━━━━\n` +
                `${lines.join("\n\n")}\n\n` +
                `💡 Lệnh:\n` +
                `• ${prefix}box info <stt|id>\n` +
                `• ${prefix}box out <stt|id>\n` +
                `• ${prefix}box add <uid> [threadID]`
            );
        }

        const resolveTargetID = (query) => {
            if (!query) return null;
            const index = parseInt(query, 10);
            if (!Number.isNaN(index) && index >= 1 && index <= threads.length && String(index) === query) {
                return String(threads[index - 1].threadID || threads[index - 1].id);
            }
            const found = threads.find((t) => String(t.threadID || t.id) === query);
            if (found) return String(found.threadID || found.id);
            return /^\d+$/.test(query) ? query : null;
        };

        if (action === "info") {
            const targetID = resolveTargetID(args[1]?.trim()) || (event.isGroup ? String(event.threadID) : null);
            if (!targetID) return reply(`⚠️ Cú pháp: ${prefix}box info <stt|threadID>`);
            try {
                const info = await api.getThreadInfo(targetID, { forceRefresh: true });
                const admins = Array.isArray(info?.adminIDs) ? info.adminIDs.map((a) => String(a?.id ?? a)) : [];
                return reply(
                    `📋 THÔNG TIN BOX\n` +
                    `━━━━━━━━━━━━━━\n` +
                    `• Tên: ${info?.threadName || info?.name || "Nhóm không tên"}\n` +
                    `• Thread ID: ${targetID}\n` +
                    `• Thành viên: ${info?.participantIDs?.length ?? "?"}\n` +
                    `• Số QTV: ${admins.length}\n` +
                    `• E2EE: ${info?.isE2EE ? "Có" : "Không"}\n` +
                    `• Link tham gia: ${info?.joinableLink || "Không bật"}`
                );
            } catch (err) {
                return reply(`❌ Lỗi lấy thông tin box: ${err.message}`);
            }
        }

        if (action === "add" || action === "join") {
            const userID = args[1]?.trim();
            const targetID = resolveTargetID(args[2]?.trim()) || (event.isGroup ? String(event.threadID) : null);
            if (!userID || !/^\d+$/.test(userID) || !targetID) {
                return reply(`⚠️ Cú pháp: ${prefix}box add <userID> [threadID|stt]`);
            }
            try {
                if (typeof api.addUserToGroup !== "function") {
                    return reply("❌ API hiện tại chưa có addUserToGroup.");
                }
                await api.addUserToGroup(userID, targetID);
                return reply(`✅ Đã thêm UID ${userID} vào box ${targetID}!`);
            } catch (err) {
                return reply(`❌ Lỗi thêm thành viên vào box: ${err.message}`);
            }
        }

        if (action === "out" || action === "leave") {
            const query = args[1]?.trim();
            const targetID = resolveTargetID(query);
            if (!targetID) {
                return reply(`⚠️ Vui lòng nhập STT hoặc ID box cần rời!\nVí dụ: ${prefix}box out 1`);
            }
            const target = threads.find((t) => String(t.threadID || t.id) === targetID);
            const name = target?.threadName || target?.name || targetID;
            try {
                await api.removeUserFromGroup(botID, targetID);
                return reply(`✅ Bot đã rời khỏi box ${name} (${targetID}) thành công!`);
            } catch (err) {
                return reply(`❌ Lỗi khi rời box ${name}: ${err.message}`);
            }
        }

        return reply(`⚠️ Cú pháp: ${prefix}box [list|info|add|out]`);
    }
};
