module.exports = {
    name: "math",
    description: "Tính toán biểu thức toán học nhanh",
    category: "Tiện ích",
    aliases: ["tinh", "calc"],
    cooldown: 2,
    permissions: 0,

    async execute(ctx) {
        const { args, reply, prefix } = ctx;
        const expr = args.join(" ").trim();
        if (!expr) return reply(`⚠️ Nhập biểu thức cần tính! Ví dụ: ${prefix}math (12 + 8) * 3`);

        // Chỉ cho phép ký tự toán học an toàn (chống code injection)
        if (!/^[\d\s+\-*/().%^,a-zA-Z]+$/.test(expr)) {
            return reply("❌ Biểu thức chứa ký tự không hợp lệ!");
        }

        const safeExpr = expr
            .replace(/\^/g, "**")
            .replace(/\bpi\b/gi, "Math.PI")
            .replace(/\bsqrt\b/gi, "Math.sqrt")
            .replace(/\babs\b/gi, "Math.abs")
            .replace(/\bsin\b/gi, "Math.sin")
            .replace(/\bcos\b/gi, "Math.cos")
            .replace(/\btan\b/gi, "Math.tan")
            .replace(/\blog\b/gi, "Math.log10")
            .replace(/\bln\b/gi, "Math.log")
            .replace(/\bround\b/gi, "Math.round")
            .replace(/\bfloor\b/gi, "Math.floor")
            .replace(/\bceil\b/gi, "Math.ceil")
            .replace(/\bpow\b/gi, "Math.pow");

        if (/[a-zA-Z_$]/.test(safeExpr.replace(/Math\.(PI|sqrt|abs|sin|cos|tan|log10|log|round|floor|ceil|pow)/g, ""))) {
            return reply("❌ Chỉ hỗ trợ các hàm toán cơ bản: sqrt, abs, sin, cos, tan, log, ln, round, floor, ceil, pow, pi.");
        }

        try {
            // eslint-disable-next-line no-new-func
            const result = Function(`"use strict"; return (${safeExpr});`)();
            if (typeof result !== "number" || !Number.isFinite(result)) {
                return reply("❌ Kết quả không hợp lệ (có thể chia cho 0 hoặc vượt giới hạn).");
            }
            const pretty = Number.isInteger(result) ? result : Number(result.toFixed(6));
            return reply(`🧮 ${expr} = ${pretty}`);
        } catch {
            return reply(`❌ Không thể tính biểu thức: ${expr}`);
        }
    }
};
