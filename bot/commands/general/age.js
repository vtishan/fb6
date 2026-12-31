module.exports = {
    name: "age",
    description: "Tính tuổi chính xác từ ngày tháng năm sinh",
    category: "Tiện ích",
    aliases: ["tuoi", "tinhtuoi"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const input = args.join(" ").trim();
        const match = input.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (!match) {
            return reply(`⚠️ Nhập ngày sinh theo dạng DD/MM/YYYY!\nVí dụ: ${prefix}age 15/08/2006`);
        }
        const day = Number(match[1]);
        const month = Number(match[2]);
        const year = Number(match[3]);
        const birth = new Date(year, month - 1, day);
        if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) {
            return reply("❌ Ngày sinh không tồn tại!");
        }
        const now = new Date();
        if (birth > now) return reply("🤡 Bạn đến từ tương lai à? Chưa sinh mà đòi tính tuổi!");

        let years = now.getFullYear() - year;
        const mDiff = now.getMonth() - (month - 1);
        if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) years--;

        const diffDays = Math.floor((now - birth) / 86400000);
        const nextBday = new Date(now.getFullYear(), month - 1, day);
        if (nextBday < now) nextBday.setFullYear(now.getFullYear() + 1);
        const daysLeft = Math.ceil((nextBday - now) / 86400000);

        return reply(
            `🎂 KẾT QUẢ TÍNH TUỔI\n` +
            `━━━━━━━━━━━━━━\n` +
            `• Ngày sinh: ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}\n` +
            `• Tuổi hiện tại: ${years} tuổi\n` +
            `• Đã sống: ${diffDays.toLocaleString("vi-VN")} ngày\n` +
            `• Còn ${daysLeft} ngày nữa tới sinh nhật tiếp theo 🎉`
        );
    }
};
