const maCat = new Set(["413", "414"]);

function kiemTraDangNhap({ tag, attrs }) {
  if (tag !== "stream:error" && tag !== "failure") return;
  const ma = attrs.reason ?? attrs.code;
  const loi = new Error(
    `Messenger từ chối kết nối E2EE${/^\d+$/.test(ma ?? "") ? ` (mã ${ma})` : ""}.`,
  );
  if (maCat.has(ma)) loi.code = "E2EE_CAT_REJECTED";
  throw loi;
}

module.exports = { kiemTraDangNhap };
