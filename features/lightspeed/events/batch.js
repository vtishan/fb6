const { docMa, lenhTin } = require("../protocol/payload");
const { chiMucTep } = require("./messages/attachments");
const { lenhHopThu } = require("./threads/updates");
const { lenhSuKien } = require("./threads/format");
const { lenhChuyenTiepQuanTri } = require("./admin-bridge");

// Vị trí khóa liên kết giữa các thủ tục trong cùng một gói Lightspeed.
const viTriChiMuc = new Map([
  ...chiMucTep,
  ["applyAdminMessageCTAV2", [0, 2]],
  ["insertAttachmentCta", [3, 5]],
  ["addParticipantIdToGroupThread", [0]],
  ["removeParticipantFromThread", [0]],
  ["setThreadImageURL", [0]],
  ["syncUpdateThreadName", [1]],
  ["verifyContactRowExists", [0]],
  ["addPollForThread", [2]],
  ["addPollOption", [1]],
  ["deleteMessage", [1]],
  ["updateThreadTheme", [0]],
]);

function docLenhSuKien(batch, realtime, giaiDoan) {
  const lenh = [];
  const cacTin = [];
  const suKien = [];
  let chiMuc;
  let daRoi;
  for (const thuTuc of batch.lenh) {
    const ten = thuTuc[1];
    if (lenhTin.has(ten)) {
      if (giaiDoan !== "mailbox-page") cacTin.push(thuTuc);
      continue;
    }
    if (lenhHopThu.has(ten)) lenh.push(thuTuc);
    if (!realtime) continue;
    const lenhGhim = ten === "setPinnedMessage" || ten === "setOrUnsetPinnedMessage";
    if (lenhGhim && batch.pins && !batch.pins.has(thuTuc)) continue;
    if (lenhSuKien.has(ten) || ten === lenhChuyenTiepQuanTri || ten === "upsertReaction" || ten === "deleteReaction") suKien.push(thuTuc);

    const viTri = viTriChiMuc.get(ten);
    const id = viTri && docMa(thuTuc, viTri[0]);
    if (!id) continue;
    const [, viTriTin, nhan = ten] = viTri;
    const khoa = viTriTin == null
      ? nhan + ":" + id
      : nhan + ":" + id + ":" + docMa(thuTuc, viTriTin);
    const dong = (chiMuc ??= new Map()).get(khoa);
    if (dong) dong.push(thuTuc);
    else chiMuc.set(khoa, [thuTuc]);

    if (ten === "removeParticipantFromThread") {
      const ma = docMa(thuTuc, 1);
      const cacMa = (daRoi ??= new Map()).get(id);
      if (cacMa) cacMa.add(ma);
      else daRoi.set(id, new Set([ma]));
    }
  }
  return { lenh, cacTin, suKien, chiMuc, daRoi };
}

module.exports = { docLenhSuKien };
