const { extractTargetUserID } = require("../../utils/format");

module.exports = {
    name: "info",
    description: "Xem thông tin người dùng Facebook hoặc thông tin bản thân",
    category: "Tiện ích",
    aliases: ["userinfo", "whois"],
    cooldown: 5,
    permissions: 0,

    async execute(ctx) {
        const { api, event, args, reply } = ctx;
        const targetID = extractTargetUserID(event, args) || String(event.senderID);

        try {
            const data = await api.getUserInfo(targetID);
            const user = data?.[targetID] || data?.[String(targetID)] || Object.values(data || {})[0];
            if (!user) {
                return reply(`❌ Không tìm thấy thông tin cho UID: ${targetID}`);
            }

            const genderMap = { 1: "Nữ", 2: "Nam", MALE: "Nam", FEMALE: "Nữ" };
            const gender = genderMap[user.gender] || (user.gender ? String(user.gender) : "Không rõ");

            return reply(
                `👤 THÔNG TIN NGƯỜI DÙNG\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Tên: ${user.name || "Không rõ"}\n` +
                `• UID: ${targetID}\n` +
                `• Username: ${user.username || "Không có"}\n` +
                `• Giới tính: ${gender}\n` +
                `• Bạn bè: ${user.isFriend === true ? "Có" : user.isFriend === false ? "Không" : "Không rõ"}\n` +
                `• Trang cá nhân: ${user.profileUrl || `https://facebook.com/${targetID}`}`
            );
        } catch (err) {
            return reply(`❌ Lỗi khi lấy thông tin người dùng: ${err.message}`);
        }
    }
};
