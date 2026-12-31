const { getThreadStats, resetThreadStats } = require("../../utils/checktt");
const { checkPermission, isDeveloper } = require("../../utils/permissions");
const { isAdmin } = require("../../utils/settings");
const { extractTargetUserID } = require("../../utils/format");

function getAdminSet(info) {
    const set = new Set();
    if (Array.isArray(info?.adminIDs)) {
        for (const a of info.adminIDs) {
            const id = typeof a === "object" ? (a?.id ?? a?.userID) : a;
            if (id != null) set.add(String(id));
        }
    }
    return set;
}

function parseKickIndices(raw) {
    const cleaned = String(raw || "").trim();
    if (!cleaned) return null;
    // Chỉ chấp nhận chuỗi số nguyên dương cách nhau bằng khoảng trắng hoặc dấu phẩy (VD: "1 4 2 5")
    if (!/^\d+(?:[\s,]+\d+)*$/.test(cleaned)) return null;
    const nums = cleaned.split(/[\s,]+/).map((n) => parseInt(n, 10)).filter((n) => Number.isSafeInteger(n) && n > 0);
    return Array.from(new Set(nums));
}

function isProtectedUser(uid, botID, adminSet, requesterID) {
    const id = String(uid);
    if (botID && id === String(botID)) return "Bot đẹp trai nhất box";
    if (requesterID && id === String(requesterID)) return "chính bạn";
    if (isDeveloper(id)) return "👑 VUA (bất khả xâm phạm)";
    if (isAdmin(id)) return "Admin Bot";
    if (adminSet.has(id)) return "QTV nhóm";
    return null;
}

module.exports = {
    name: "checktt",
    description: "Kiểm tra tương tác thành viên theo tuần và reply STT để kick (chỉ QTV)",
    category: "Quản trị",
    aliases: ["tt", "checktuongtac", "tuongtac"],
    usage: [
        "{prefix}checktt — Xem bảng tương tác từ cao → thấp (gồm cả bot)",
        "{prefix}checktt top — Xem top tương tác cao nhất",
        "{prefix}checktt low — Xem từ ít tương tác nhất lên trước",
        "{prefix}checktt all — Xem toàn bộ thành viên trong nhóm",
        "{prefix}checktt @user / reply / UID — Xem riêng 1 thành viên",
        "{prefix}checktt <số> — Kick toàn bộ thành viên có ≤ số tin đó (VD: {prefix}checktt 0)",
        "{prefix}checktt reset — Reset thống kê tuần hiện tại",
        "Reply STT vào danh sách (VD: 1 4 2 5) — Kick các thành viên đã chọn"
    ],
    cooldown: 5,
    permissions: 1, // Chỉ QTV nhóm / NDH / Admin Bot / Developer

    async execute(ctx) {
        const { api, event, args, bot, botID, reply, getUserName, prefix } = ctx;
        if (!event.isGroup) {
            return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");
        }

        const threadID = String(event.threadID);
        const senderID = String(event.senderID);

        const isDev = isDeveloper(senderID);

        // Ưu tiên làm mới trực tiếp từ Facebook; nếu lỗi mạng/GraphQL thì fallback sang cache
        let threadInfo = null;
        let infoErr = null;
        try {
            threadInfo = await api.getThreadInfo(threadID, { forceRefresh: true });
        } catch (err) {
            infoErr = err;
            try {
                threadInfo = await api.getThreadInfo(threadID);
            } catch (err2) {
                infoErr = err2 || err;
            }
        }

        if (!isDev) {
            if (!threadInfo) {
                return reply(`❌ Không thể lấy thông tin nhóm để xác thực quyền QTV: ${infoErr?.message || "lỗi không xác định"}`);
            }
            const allowed = await checkPermission(api, threadID, senderID, 1, threadInfo);
            if (!allowed) {
                return reply("⛔ Chỉ Quản trị viên nhóm (QTV) mới được dùng lệnh checktt!");
            }
        }

        const sub = args[0]?.toLowerCase();
        const isBulkKickThreshold = args.length === 1 && /^\d+$/.test(args[0]) && Number(args[0]) <= 100000;

        // Reset thủ công
        if (sub === "reset" || sub === "rs") {
            const fresh = resetThreadStats(threadID);
            return reply(
                `🔄 ĐÃ RESET TƯƠNG TÁC TUẦN\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Tuần: ${fresh.weekKey}\n` +
                `• Mọi chỉ số đã đưa về 0.`
            );
        }

        const stats = getThreadStats(threadID);

        // Kick hàng loạt theo ngưỡng số tin: !checktt 0 (kick <= 0 tin), !checktt 5 (kick <= 5 tin)
        if (isBulkKickThreshold) {
            const maxMessages = Number(args[0]);
            const adminSet = getAdminSet(threadInfo);
            if (threadInfo && botID && !adminSet.has(String(botID))) {
                return reply("❌ Bot chưa là Quản trị viên nhóm nên không thể kick thành viên!");
            }
            const participantIDs = Array.isArray(threadInfo?.participantIDs)
                ? threadInfo.participantIDs.map(String).filter(Boolean)
                : Object.keys(stats.members);

            if (!participantIDs.length) {
                return reply("❌ Không lấy được danh sách thành viên để lọc.");
            }

            const targets = participantIDs.filter((uid) => (Number(stats.members[uid]) || 0) <= maxMessages);
            if (!targets.length) {
                return reply(`🍃 Không có thành viên nào có ≤ ${maxMessages} tin nhắn trong tuần ${stats.weekKey}.`);
            }

            const kicked = [];
            const skippedProtected = [];
            const failed = [];

            for (const uid of targets) {
                const protectedReason = isProtectedUser(uid, botID, adminSet, senderID);
                if (protectedReason) {
                    skippedProtected.push(`${await getUserName(uid)} (${protectedReason})`);
                    continue;
                }
                const name = await getUserName(uid);
                try {
                    await api.removeUserFromGroup(String(uid), threadID);
                    kicked.push(`${name} (${Number(stats.members[uid]) || 0} tin)`);
                    await new Promise((r) => setTimeout(r, 700));
                } catch (err) {
                    failed.push(`${name} (${err.message})`);
                }
            }

            const report = [
                `👢 LỌC THÀNH VIÊN ≤ ${maxMessages} TIN (${stats.weekKey})`,
                `━━━━━━━━━━━━━━`
            ];
            if (kicked.length) report.push(`✅ Đã kick (${kicked.length}):\n• ${kicked.slice(0, 25).join("\n• ")}${kicked.length > 25 ? `\n• ... và ${kicked.length - 25} người khác` : ""}`);
            if (skippedProtected.length) report.push(`🛡️ Đã bảo vệ (${skippedProtected.length}):\n• ${skippedProtected.slice(0, 15).join("\n• ")}${skippedProtected.length > 15 ? `\n• ... và ${skippedProtected.length - 15} người khác` : ""}`);
            if (failed.length) report.push(`❌ Thất bại (${failed.length}):\n• ${failed.slice(0, 10).join("\n• ")}`);
            return reply(report.join("\n\n"));
        }

        // Kiểm tra 1 thành viên cụ thể (@tag / reply / UID)
        const singleUID = (sub !== "top" && sub !== "low" && sub !== "all" && (event.messageReply?.senderID || Object.keys(event.mentions || {}).length || /^\d+$/.test(args[0] || "")))
            ? extractTargetUserID(event, args)
            : null;
        if (singleUID) {
            const count = Number(stats.members[singleUID]) || 0;
            const name = await getUserName(singleUID);
            return reply(
                `📊 TƯƠNG TÁC TUẦN (${stats.weekKey})\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Thành viên: ${name}\n` +
                `• UID: ${singleUID}\n` +
                `• Số tin nhắn: ${count} / ${stats.total} tin`
            );
        }

        // Ghép toàn bộ thành viên hiện tại trong nhóm (GỒM CẢ BOT và người 0 tin nhắn)
        const participantSet = new Set(
            Array.isArray(threadInfo?.participantIDs)
                ? threadInfo.participantIDs.map(String).filter(Boolean)
                : Object.keys(stats.members)
        );
        if (botID) participantSet.add(String(botID));
        const participantIDs = Array.from(participantSet);

        const adminSet = getAdminSet(threadInfo);
        const mode = sub === "low" ? "low" : (sub === "all" ? "all" : "top");

        const ranked = participantIDs.map((uid) => ({
            uid,
            count: Number(stats.members[uid]) || 0,
            isGroupAdmin: adminSet.has(uid),
            isBot: Boolean(botID && uid === String(botID))
        }));

        if (mode === "low") {
            ranked.sort((a, b) => a.count - b.count || a.uid.localeCompare(b.uid));
        } else {
            // Mặc định (!checktt / !checktt top / !checktt all): cao nhất → thấp nhất
            ranked.sort((a, b) => b.count - a.count || a.uid.localeCompare(b.uid));
        }

        if (!ranked.length) {
            return reply("🍃 Không có thành viên nào trong danh sách.");
        }

        const displayList = mode === "all" ? ranked : ranked.slice(0, 30);
        const lines = [];
        for (let i = 0; i < displayList.length; i++) {
            const item = displayList[i];
            const name = await getUserName(item.uid);
            const badges = [];
            if (item.isBot) badges.push("BOT");
            if (item.isGroupAdmin) badges.push("QTV");
            const tag = badges.length ? ` [${badges.join("/")}]` : "";
            lines.push(`${i + 1}. ${name}${tag} — ${item.count} tin`);
        }

        const title = mode === "low"
            ? `📉 DANH SÁCH ÍT TƯƠNG TÁC (${stats.weekKey})`
            : (mode === "all"
                ? `📊 TOÀN BỘ TƯƠNG TÁC TUẦN (${stats.weekKey})`
                : `🏆 TƯƠNG TÁC TUẦN (${stats.weekKey})`);

        const body =
            `${title}\n` +
            `━━━━━━━━━━━━━━\n` +
            `${lines.join("\n")}\n\n` +
            `📌 Tổng tin tuần này: ${stats.total} | Thành viên: ${ranked.length}\n` +
            (displayList.length < ranked.length ? `   (Đang hiển thị ${displayList.length}/${ranked.length}, dùng ${prefix}checktt all để xem hết)\n` : "") +
            `🔄 Tự động reset mỗi Thứ Hai (00:00 VN)\n` +
            `👉 QTV reply các STT để kick (VD: 1 4 2 5)\n` +
            `   Hoặc ${prefix}checktt 0 để kick toàn bộ người 0 tin (hết hạn sau 2 phút).`;

        const sent = await reply(body);
        if (sent?.messageID) {
            bot.registerReply(sent.messageID, {
                commandName: "checktt",
                threadID,
                authorID: senderID,
                ttlMs: 120000,
                items: displayList.map((item) => item.uid)
            });
        }
    },

    async handleReply(ctx, record) {
        const { api, event, bot, botID, reply, getUserName } = ctx;
        const threadID = String(event.threadID);
        const senderID = String(event.senderID);

        // Khóa chặt đúng nhóm & đúng QTV đã mở danh sách
        if (!event.isGroup || threadID !== String(record.threadID)) return;
        if (senderID !== String(record.authorID)) return;

        const raw = String(event.body || "").trim();
        const lower = raw.toLowerCase();

        if (lower === "hủy" || lower === "huy" || lower === "cancel") {
            bot.clearReply(record);
            if (record.messageID) {
                try {
                    await api.unsendMessage(record.messageID, {
                        threadID,
                        isGroup: true,
                        isE2EE: Boolean(event.isE2EE)
                    });
                } catch {}
            }
            return reply("✅ Đã hủy thao tác kick từ danh sách checktt.");
        }

        const indices = parseKickIndices(raw);
        if (!indices || !indices.length) return;

        // Hủy phiên ngay để chống replay/double-submit
        bot.clearReply(record);

        const isDev = isDeveloper(senderID);

        // Xác thực lại quyền QTV mới nhất từ Facebook ngay tại thời điểm kick (Developer luôn được phép)
        let threadInfo = null;
        let infoErr = null;
        try {
            threadInfo = await api.getThreadInfo(threadID, { forceRefresh: true });
        } catch (err) {
            infoErr = err;
            try {
                threadInfo = await api.getThreadInfo(threadID);
            } catch (err2) {
                infoErr = err2 || err;
            }
        }

        if (!isDev) {
            if (!threadInfo) {
                return reply(`❌ Không thể xác thực quyền QTV lúc này: ${infoErr?.message || "lỗi không xác định"}`);
            }
            const stillAllowed = await checkPermission(api, threadID, senderID, 1, threadInfo);
            if (!stillAllowed) {
                return reply("⛔ Bạn không còn là Quản trị viên nhóm nên không thể thực hiện thao tác kick!");
            }
        }

        const adminSet = getAdminSet(threadInfo);
        if (threadInfo && botID && !adminSet.has(String(botID))) {
            return reply("❌ Bot chưa là Quản trị viên nhóm nên không thể kick thành viên!");
        }

        const memberSet = new Set(
            Array.isArray(threadInfo?.participantIDs) ? threadInfo.participantIDs.map(String) : []
        );

        const kicked = [];
        const protectedList = [];
        const failed = [];
        const invalid = [];

        for (const num of indices) {
            const targetUID = record.items?.[num - 1];
            if (!targetUID) {
                invalid.push(num);
                continue;
            }
            if (memberSet.size && !memberSet.has(String(targetUID))) {
                invalid.push(`${num} (đã rời nhóm)`);
                continue;
            }
            const protectedReason = isProtectedUser(targetUID, botID, adminSet, senderID);
            if (protectedReason) {
                const name = await getUserName(targetUID);
                protectedList.push(`#${num} ${name} (${protectedReason})`);
                continue;
            }
            const name = await getUserName(targetUID);
            try {
                await api.removeUserFromGroup(String(targetUID), threadID);
                kicked.push(`#${num} ${name}`);
                if (indices.length > 1) {
                    await new Promise((r) => setTimeout(r, 700));
                }
            } catch (err) {
                failed.push(`#${num} ${name} (${err.message})`);
            }
        }

        if (record.messageID) {
            try {
                await api.unsendMessage(record.messageID, {
                    threadID,
                    isGroup: true,
                    isE2EE: Boolean(event.isE2EE)
                });
            } catch {}
        }

        const report = [`👢 KẾT QUẢ LỌC THÀNH VIÊN (CHECKTT)`, `━━━━━━━━━━━━━━`];
        if (kicked.length) report.push(`✅ Đã kick (${kicked.length}):\n• ${kicked.join("\n• ")}`);
        if (protectedList.length) report.push(`🛡️ Đã bảo vệ (${protectedList.length}):\n• ${protectedList.join("\n• ")}`);
        if (failed.length) report.push(`❌ Thất bại (${failed.length}):\n• ${failed.join("\n• ")}`);
        if (invalid.length) report.push(`⚠️ STT không hợp lệ: ${invalid.join(", ")}`);
        return reply(report.join("\n\n"));
    }
};
