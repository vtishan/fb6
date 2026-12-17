const { docJson } = require("../../../../shared/data");

function* docGoi(duLieu) {
  if (Buffer.isBuffer(duLieu)) duLieu = duLieu.toString("utf8");
  if (typeof duLieu === "string") {
    const vanBan = duLieu.includes("\x1b")
      ? duLieu.replace(/\x1b\[[\d;]*m/g, "")
      : duLieu;
    duLieu = docJson(vanBan);
    if (duLieu == null) {
      for (const [dong] of vanBan.matchAll(/[^\r\n]+/g)) yield docJson(dong);
      return;
    }
  }
  if (Array.isArray(duLieu)) yield* duLieu;
  else yield duLieu;
}

function coLoi(goi) {
  return Boolean(goi.error_code && goi.error_code !== "0");
}

module.exports = { docGoi, coLoi };
