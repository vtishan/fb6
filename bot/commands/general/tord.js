const TRUTHS = [
    "Lần gần nhất bạn nói dối là khi nào và nói dối chuyện gì?",
    "Ai là người bạn từng thích thầm lâu nhất?",
    "Điều ngại ngùng nhất bạn từng làm trước mặt crush là gì?",
    "Nếu được xóa 1 kỷ niệm trong quá khứ, bạn sẽ chọn chuyện gì?",
    "Bạn từng stalk Facebook ai nhiều nhất trong tuần này?",
    "Tật xấu lớn nhất của bạn mà ít ai biết là gì?",
    "Đã từng ghost tin nhắn ai trong box này chưa?"
];

const DARES = [
    "Đổi biệt danh trong box thành 'Con mèo ngốc' trong 30 phút!",
    "Nhắn 1 câu thả thính sến rện cho người bạn vừa nghĩ tới!",
    "Gửi 1 bức ảnh dìm hàng bản thân lên nhóm!",
    "Gọi điện hoặc gửi voice hát 1 câu bất kỳ!",
    "Khen người nhắn tin ngay trước bạn 3 câu thật lòng!",
    "Dùng icon 🤡 ở cuối mọi câu chat trong 15 phút!",
    "Tỏ tình giả vờ với bot xem bot phản ứng sao!"
];

module.exports = {
    name: "tord",
    description: "Chơi Thật hay Thách (Truth or Dare)",
    category: "Tiện ích",
    aliases: ["truthordare", "thathaythach"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const mode = ctx.args[0]?.toLowerCase();
        const isTruth = mode === "t" || mode === "truth" || mode === "that"
            ? true
            : (mode === "d" || mode === "dare" || mode === "thach" ? false : Math.random() < 0.5);
        const pool = isTruth ? TRUTHS : DARES;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        return ctx.reply(
            `${isTruth ? "🗣️ THẬT (TRUTH)" : "🔥 THÁCH (DARE)"}\n` +
            `━━━━━━━━━━━━━━\n` +
            `${picked}`
        );
    }
};
