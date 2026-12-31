const LINES = [
    "Não bạn chắc dùng bản dùng thử 7 ngày nên mới hay lag vậy đó.",
    "Nói chuyện với bạn làm mình hiểu vì sao bàn phím có nút Delete.",
    "Đừng tỏ ra nguy hiểm khi độ phân giải cuộc đời bạn còn đang 144p.",
    "Miệng bạn phát sóng còn nhanh hơn 5G nhưng nội dung thì toàn 2G.",
    "Tự tin là tốt, nhưng tự tin kiểu bạn thì người ta gọi là liều mạng."
];

module.exports = {
    name: "dizz",
    description: "Thả một câu cà khịa hài hước vui vẻ",
    category: "Tiện ích",
    aliases: ["khia", "roast"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const line = LINES[Math.floor(Math.random() * LINES.length)];
        return ctx.reply(`🔥 ${line}`);
    }
};
