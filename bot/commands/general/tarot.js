const CARDS = [
    ["The Fool (Kẻ Khờ)", "Khởi đầu mới đầy bất ngờ! Đừng sợ thử điều chưa từng làm."],
    ["The Magician (Ảo Thuật Gia)", "Bạn đang có đủ mọi thứ trong tay để tạo nên kỳ tích."],
    ["The High Priestess (Nữ Tư Tế)", "Hãy tin vào trực giác của bạn — có điều gì đó sắp lộ diện."],
    ["The Empress (Hoàng Hậu)", "Năng lượng dồi dào, tài lộc và tình cảm đều khởi sắc."],
    ["The Emperor (Hoàng Đế)", "Kỷ luật và quyết đoán sẽ giúp bạn nắm thế chủ động."],
    ["The Lovers (Đôi Tình Nhân)", "Một lựa chọn quan trọng liên quan đến tình cảm hoặc mối quan hệ."],
    ["The Chariot (Cỗ Xe)", "Tốc độ và sự tập trung sẽ đưa bạn tới chiến thắng."],
    ["Strength (Sức Mạnh)", "Sự kiên nhẫn và bình tĩnh mạnh hơn mọi cơn nóng giận."],
    ["Wheel of Fortune (Bánh Xe Số Phận)", "Vận may đang xoay chuyển — cơ hội bất ngờ sắp gõ cửa!"],
    ["The Star (Ngôi Sao)", "Hy vọng và cảm hứng đang quay trở lại, cứ tự tin bước tiếp."],
    ["The Sun (Mặt Trời)", "Niềm vui lớn, năng lượng tích cực và thành công rõ rệt!"],
    ["The Moon (Mặt Trăng)", "Đừng vội tin mọi thứ bạn thấy, hãy kiểm tra kỹ trước khi quyết định."],
    ["The World (Thế Giới)", "Một chặng đường khép lại trọn vẹn để mở ra chương mới rực rỡ."]
];

module.exports = {
    name: "tarot",
    description: "Bốc ngẫu nhiên 1 lá bài Tarot kèm thông điệp",
    category: "Tiện ích",
    aliases: ["baitarot"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const question = ctx.args.join(" ").trim();
        const [name, meaning] = CARDS[Math.floor(Math.random() * CARDS.length)];
        const reversed = Math.random() < 0.35;
        return ctx.reply(
            `🔮 BÓI BÀI TAROT\n` +
            `━━━━━━━━━━━━━━\n` +
            (question ? `❓ Câu hỏi: ${question}\n` : "") +
            `🃏 Lá bài: ${name}${reversed ? " (Ngược)" : " (Xuôi)"}\n` +
            `📜 Thông điệp: ${reversed ? `Cẩn thận chững lại một nhịp — ${meaning}` : meaning}`
        );
    }
};
