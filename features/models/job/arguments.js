function docID(giaTri, ten) {
  if (!["string", "number", "bigint"].includes(typeof giaTri) ||
      (typeof giaTri === "number" && !Number.isSafeInteger(giaTri))) {
    throw new TypeError(`${ten} phải là chuỗi hoặc số nguyên an toàn.`);
  }
  const id = String(giaTri).trim();
  if (!id) throw new TypeError(`${ten} không được rỗng.`);
  return id;
}

function docTin(tin) {
  if (tin && typeof tin === "object") {
    return { tin, messageID: docID(tin.messageID ?? tin.messageId ?? tin.message_id ?? tin.mid ?? tin.id, "messageID") };
  }
  return { messageID: docID(tin, "messageID") };
}

function docIDSo(giaTri, ten) {
  const id = docID(giaTri, ten);
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 0x7fff_ffff_ffff_ffffn) {
    throw new TypeError(`${ten} phải là số nguyên dương 64 bit.`);
  }
  return id;
}

function docKeyThread(threadID, options) {
  const key = docIDSo(threadID, "threadID");
  if (options.threadKey != null && docIDSo(options.threadKey, "threadKey") !== key) {
    throw new TypeError("threadKey chưa được xác minh thuộc threadID đã truyền.");
  }
  return key;
}

function docOTID(tin, options) {
  const id = docIDSo(options.offlineThreadingID ?? tin?.offlineThreadingID, "offlineThreadingID");
  if (tin?.offlineThreadingID != null && docIDSo(tin.offlineThreadingID, "offlineThreadingID") !== id) {
    throw new TypeError("offlineThreadingID không khớp thông tin tin nhắn.");
  }
  return id;
}

function docThamSoTrang({ limit = 20, timestamp = null }) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit === Number.MAX_SAFE_INTEGER) {
    throw new TypeError("limit phải là số nguyên dương.");
  }
  if (timestamp != null) {
    timestamp = Number(docIDSo(timestamp, "timestamp"));
    if (!Number.isSafeInteger(timestamp)) throw new TypeError("timestamp phải là mốc mili giây hợp lệ.");
  }
  return { limit, timestamp };
}

module.exports = { docID, docTin, docIDSo, docKeyThread, docOTID, docThamSoTrang };
