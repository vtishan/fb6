const { soDuong } = require("./data");

function taoTep(type, {
  ID = null, filename = null, url = null, previewUrl = null, width = null, height = null,
  previewWidth = width, previewHeight = height, largePreviewUrl = null,
} = {}) {
  return {
    type, ID, filename, url, previewUrl,
    previewWidth: soDuong(previewWidth), previewHeight: soDuong(previewHeight),
    largePreviewUrl, largePreviewWidth: null, largePreviewHeight: null,
    width, height,
  };
}

function taoTin(thongTin, body, attachments = [], mentions = {}) {
  return { type: "message", ...thongTin, body, args: body.match(/\S+/g) ?? [], attachments, mentions };
}

function ganDeCap(mentions, body, id, dau, dai) {
  if (id && dai && dau + dai <= body.length) mentions[id] = body.slice(dau, dau + dai);
}

function taoThongTin(threadID, isGroup, senderID = null, messageID = null, timestamp = null, thanhVien) {
  return { senderID, threadID, messageID, timestamp, isGroup, participantIDs: thanhVien ? [...thanhVien] : [] };
}

function ganTraLoi(tin, { senderID, messageID, timestamp = null }, body, attachments) {
  const { threadID, isGroup } = tin;
  tin.type = "message_reply";
  tin.replyToMessageId = messageID;
  tin.messageReply = taoTin({ senderID, threadID, messageID, isGroup, timestamp }, body, attachments);
}

function taoThuHoi(thongTin, thayDoi) {
  return { type: "message_unsend", ...thongTin, ...thayDoi };
}

function taoSuKien(thongTin, logMessageType, logMessageData, logMessageBody = "") {
  return { type: "event", ...thongTin, logMessageType, logMessageData, logMessageBody, author: thongTin.senderID };
}

function taoLog(thongTin, kind, rawType, data, loai = `log:${kind}`, chiTiet = {}) {
  const logData = Object.fromEntries(
    Object.entries({ ...data, ...chiTiet }).filter(([, value]) => value !== undefined),
  );
  return { ...taoSuKien(thongTin, loai, logData, data.adminText ?? ""), kind, rawType };
}

module.exports = { taoThongTin, taoTin, taoTep, ganDeCap, ganTraLoi, taoThuHoi, taoSuKien, taoLog };
