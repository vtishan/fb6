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
                `🕵️ HỒ SƠ MẬT ĐƯỢC KHAI QUẬT\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Danh tánh: ${user.name || "Người vô danh"}\n` +
                `• UID: ${targetID}\n` +
                `• Biệt danh: ${user.username || "Chưa đặt (chắc lười)"}\n` +
                `• Giới tính: ${gender}\n` +
                `• Quan hệ vs Bot: ${user.isFriend === true ? "Anh em chí cốt" : user.isFriend === false ? "Người dưng ngược lối" : "Mập mờ"}\n` +
                `• Link soi: ${user.profileUrl || `https://facebook.com/${targetID}`}`
            );
        } catch (err) {
            return reply(`❌ Lỗi khi lấy thông tin người dùng: ${err.message}`);
        }
    }
};
