module.exports = {
    name: "thoitiet",
    description: "Xem thời tiết hiện tại của một tỉnh/thành phố",
    category: "Tiện ích",
    aliases: ["weather", "ttiet"],
    cooldown: 4,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const city = args.join(" ").trim();
        if (!city) return reply(`⚠️ Nhập tên thành phố! Ví dụ: ${prefix}thoitiet Ha Noi`);

        try {
            const url = `https://wttr.in/${encodeURIComponent(city)}?format=j1&lang=vi`;
            const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const cur = data?.current_condition?.[0];
            if (!cur) return reply(`❌ Không tìm thấy thời tiết cho "${city}".`);
            const area = data?.nearest_area?.[0]?.areaName?.[0]?.value || city;
            const desc = cur.lang_vi?.[0]?.value || cur.weatherDesc?.[0]?.value || "Không rõ";
            return reply(
                `🌤️ THỜI TIẾT: ${area}\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Trạng thái: ${desc}\n` +
                `• Nhiệt độ: ${cur.temp_C}°C (cảm giác như ${cur.FeelsLikeC}°C)\n` +
                `• Độ ẩm: ${cur.humidity}%\n` +
                `• Gió: ${cur.windspeedKmph} km/h\n` +
                `• Tầm nhìn: ${cur.visibility} km`
            );
        } catch (err) {
            return reply(`❌ Không lấy được dữ liệu thời tiết: ${err.message}`);
        }
    }
};
