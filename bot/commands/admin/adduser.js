const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "adduser",
    description: "Thêm thành viên vào nhóm bằng UID hoặc link Facebook",
    category: "Quản trị",
    aliases: ["add", "themtv"],
    cooldown: 5,
    permissions: 1, // QTV nhóm / Dev

    async execute(ctx) {
        const { api, event, args, reply, getUserName, prefix } = ctx;
        if (!event.isGroup) return reply("❌ Lệnh này chỉ dùng trong nhóm chat!");

        let targetID = extractTargetUserID(event, args);
        const raw = args[0]?.trim() || "";
        if (!targetID && /^https?:\/\//i.test(raw) && typeof api.getUserID === "function") {
            try {
                const res = await api.getUserID(raw);
                const found = Array.isArray(res) ? res[0]?.userID : (res?.userID || res?.id);
                if (found) targetID = String(found);
            } catch {}
        }

        if (!targetID) {
            return reply(`⚠️ Vui lòng nhập UID, tag/reply hoặc link Facebook!\nVí dụ: ${prefix}adduser 100081680783009`);
        }

        try {
            await api.addUserToGroup(String(targetID), String(event.threadID));
            const name = await getUserName(targetID);
            return reply(`✅ Đã mời ${name} (${targetID}) vào nhóm thành công!`);
        } catch (err) {
            return reply(`❌ Không thể thêm UID ${targetID}: ${err.message}`);
        }
    }
};
