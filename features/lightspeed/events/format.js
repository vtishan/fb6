const { docGiaoDich, docMa, thamSo } = require("../protocol/payload");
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
      if (thuTuc[1] === "upsertReaction") {
        const threadID = docMa(thuTuc, 0);
        const messageID = docMa(thuTuc, 2);
        const userID = docMa(thuTuc, 3);
        const rawEmoji = thamSo(thuTuc, 4);
        const reaction = typeof rawEmoji === "string" ? rawEmoji : "";
        if (threadID && messageID && userID) {
          const nhom = hopThu.nhom.get(threadID);
          const isGroup = nhom === false ? false : (nhom?.isGroup ?? messageID.startsWith("mid.$g"));
          ketQua.push({
            type: "message_reaction",
            threadID,
            messageID,
            userID,
            senderID: userID,
            reaction,
            isGroup: Boolean(isGroup),
            isE2EE: group === "95" || Boolean(kho?.doc("thread", threadID).isE2EE),
          });
        }
      } else if (thuTuc[1] === "deleteReaction") {
        const threadID = docMa(thuTuc, 0);
        const messageID = docMa(thuTuc, 1);
        const userID = docMa(thuTuc, 2);
        if (threadID && messageID && userID) {
          const nhom = hopThu.nhom.get(threadID);
          const isGroup = nhom === false ? false : (nhom?.isGroup ?? messageID.startsWith("mid.$g"));
          ketQua.push({
            type: "message_reaction",
            threadID,
            messageID,
            userID,
            senderID: userID,
            reaction: "",
            isGroup: Boolean(isGroup),
            isE2EE: group === "95" || Boolean(kho?.doc("thread", threadID).isE2EE),
          });
        }
      } else if (thuTuc[1] === lenhChuyenTiepQuanTri) {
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
