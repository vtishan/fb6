const QUOTES = [
    "Đừng cúi đầu, vương miện sẽ rơi. Đừng khóc, kẻ ghét bạn sẽ cười.",
    "Mỗi ngày trôi qua đều là cơ hội mới để trở thành phiên bản tốt hơn của chính mình.",
    "Người thật lòng sẽ không để bạn phải đoán mò vị trí của mình trong lòng họ.",
    "Thế giới này có rất nhiều người, nhưng chỉ có một phiên bản là chính bạn.",
    "Chậm lại một nhịp không phải là thua, mà là lấy đà để đi xa hơn.",
    "Thứ đáng trân trọng nhất không phải là những gì hào nhoáng, mà là người ở lại khi bạn yếu lòng."
];

module.exports = {
    name: "ngon",
    description: "Gửi một câu ngôn tình / châm ngôn ngẫu nhiên",
    category: "Tiện ích",
    aliases: ["ngôn", "quote", "chamngon"],
    cooldown: 3,
    permissions: 0,

    async execute(ctx) {
        const line = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        return ctx.reply(`💭 ${line}`);
    }
};
