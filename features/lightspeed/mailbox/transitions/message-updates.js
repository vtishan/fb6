const { docMa, thamSo } = require("../../protocol/payload");
const { laMaSo } = require("./watermarks");

const viTriTep = {
  insertAttachment: [32, 37, 39, 132],
  insertBlobAttachment: [27, 32, 34, 48],
  insertXmaAttachment: [25, 30, 32, 132],
};

function ghiTepDaBiet(tx, row) {
  const [thread, message, attachment, authority] = viTriTep[row[1]];
  const threadID = docMa(row, thread);
  const messageID = docMa(row, message);
  const attachmentID = docMa(row, attachment);
  if (threadID && messageID && attachmentID && Number(thamSo(row, authority)) >= 80) {
    const key = JSON.stringify([messageID, attachmentID]);
    tx.ghi("attachment-transition", threadID, { known: true }, key);
  }
}

function doiTep(tx, row, info, xuat) {
  const messageID = docMa(row, 2);
  const attachmentID = docMa(row, 3);
  if (!messageID || !attachmentID || String(thamSo(row, 1)) !== "0") return;
  const data = {
    attachmentID,
    action: "update",
    previewUrlLarge: thamSo(row, 21),
    previewWidthLarge: thamSo(row, 24),
    previewHeightLarge: thamSo(row, 25),
  };
  const key = JSON.stringify([messageID, attachmentID]);
  const previous = tx.doc("attachment-transition", info.threadID, key);
  if (!previous.known) return;
  const changed = ["previewUrlLarge", "previewWidthLarge", "previewHeightLarge"].some(
    (field) => data[field] !== undefined && previous[field] !== data[field],
  );
  tx.ghi("attachment-transition", info.threadID, data, key);
  if (xuat && changed) xuat({ ...info, messageID }, "attachment_updated", row[1], data);
}

function doiTongHopCamXuc(tx, row, info, xuat) {
  const messageID = docMa(row, 1);
  const reactionID = docMa(row, 2);
  const authority = Number(thamSo(row, 5));
  const soLuong = thamSo(row, 4);
  const count = Number(soLuong);
  const timestamp = docMa(row, 8);
  if (
    !messageID || !reactionID || soLuong == null ||
    !Number.isSafeInteger(count) || count < 0 || !(authority >= 80)
  ) {
    return;
  }
  const key = JSON.stringify([messageID, reactionID]);
  const previous = tx.doc("reaction-summary", info.threadID, key);
  if (laMaSo(previous.timestamp) && laMaSo(timestamp) && BigInt(previous.timestamp) > BigInt(timestamp)) return;
  const data = {
    reactionID,
    reaction: thamSo(row, 3),
    count,
    viewerIsReactor: thamSo(row, 6),
    timestamp,
  };
  const changed = previous.count !== count ||
    previous.reaction !== data.reaction ||
    previous.viewerIsReactor !== data.viewerIsReactor;
  tx.ghi("reaction-summary", info.threadID, data, key);
  if (xuat && changed) xuat({ ...info, messageID, timestamp }, "reaction_summary_changed", row[1], data);
}

module.exports = { viTriTep, ghiTepDaBiet, doiTep, doiTongHopCamXuc };
