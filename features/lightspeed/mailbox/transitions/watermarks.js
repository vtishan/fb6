const { duLieuDaDoc, duLieuDaNhan } = require("../../../../shared/events/read");
const { docMa } = require("../../protocol/payload");

function laMaSo(value) {
  return typeof value === "string" && /^\d{1,20}$/.test(value);
}

function danhDauDaDoc(tx, row, info, phat) {
  const ten = row[1];
  const { threadID } = info;
  const previous = tx.doc("thread", threadID);
  const read = ten !== "markThreadUnread";
  const time = read ? docMa(row, ten === "markThreadRead" ? 0 : 1) : null;
  if (read) {
    if (!laMaSo(time)) return;
    if (
      laMaSo(previous.readWatermark) &&
      BigInt(previous.readWatermark) >= BigInt(time) &&
      previous.read !== false
    ) return;
  } else if (previous.read === false) {
    return;
  }
  tx.ghi("thread", threadID, { read, readWatermark: time ?? undefined });
  const kind = read ? "mark_read" : "mark_unread";
  if (phat) phat(info, kind, kind, duLieuDaDoc(read, time));
}

function ghiDaNhan(tx, row, info, phat) {
  const { threadID } = info;
  const watermark = docMa(row, 0);
  const reader = docMa(row, 2);
  const time = docMa(row, 3) ?? watermark;
  if (!laMaSo(watermark) || !reader) return;
  const previous = tx.doc("member-watermark", threadID, reader).read;
  if (laMaSo(previous) && BigInt(previous) >= BigInt(watermark)) return;
  tx.ghi("member-watermark", threadID, { read: watermark }, reader);
  if (phat) {
    phat({ ...info, senderID: reader, timestamp: time }, "read_receipt", "read_receipt",
      duLieuDaNhan(reader, time, watermark));
  }
}

module.exports = { laMaSo, danhDauDaDoc, ghiDaNhan };
