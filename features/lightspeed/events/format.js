const { docGiaoDich } = require("../protocol/payload");
const { lenhChuyenTiepQuanTri, docChuyenTiepQuanTri } = require("./admin-bridge");
const { docLenhSuKien } = require("./batch");
const { phatTin } = require("./messages/format");
const { phatTinRieng } = require("./threads/format");
const { layHopThu } = require("./threads/state");
const { suaHopThu } = require("./threads/updates");

function docTinLightspeed(
  duLieu,
  trangThai = {},
  giaiDoan = "realtime",
  batches = docGiaoDich(duLieu).batches,
  kho,
) {
  const hopThu = layHopThu(trangThai);
  const ketQua = [];
  const realtime = giaiDoan === "realtime";
  for (const batch of batches) {
    if (batch.complete === false) continue;
    const { lenh, cacTin, suKien, chiMuc, daRoi } = docLenhSuKien(batch, realtime, giaiDoan);
    const group = batch.dau?.group;
    const context = { realtime, chiMuc, ketQua, daRoi, kho, group, danhSachThanhVien: batch.danhSachThanhVien };
    suaHopThu(lenh, hopThu, context);
    for (const thuTuc of cacTin) phatTin(thuTuc, hopThu, context);
    for (const thuTuc of suKien) {
      if (thuTuc[1] === lenhChuyenTiepQuanTri) {
        const event = docChuyenTiepQuanTri(thuTuc, hopThu, kho);
        if (event) ketQua.push(event);
      } else {
        phatTinRieng(thuTuc, hopThu, chiMuc, ketQua, kho);
      }
    }
    if (realtime && batch.transitions) ketQua.push(...batch.transitions);
  }
  return ketQua;
}

module.exports = { docTinLightspeed };
