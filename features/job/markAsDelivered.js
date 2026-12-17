const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docTin, docTinE2EE } = require("../models/job");
const { mauJidMessenger } = require("../e2ee/protocol/wap/stanza");
const { diaChiTin } = require("../e2ee/signal/messages/stanza");

module.exports = (context) => taoJob(context, "markAsDelivered", 1, async (job, tinGoc) => {
  const { adapter, phien, options, signal } = job;
  const { tin, messageID } = docTin(tinGoc);
  const thongTin = docTinE2EE(phien, messageID, tin, options);
  const { isGroup, isE2EE, senderID, senderJID } = thongTin;
  const threadID = docID(thongTin.threadID, "threadID");
  if (laAdapter(adapter, "markAsDelivered")) {
    return goiJobAdapter(adapter, "markAsDelivered", [threadID, messageID], { ...options, isGroup, isE2EE });
  }

  if (isE2EE) {
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng.");
    const nguoiGui = typeof senderJID === "string" && mauJidMessenger.exec(senderJID);
    if (!nguoiGui || nguoiGui[1].length > 20 || Number(nguoiGui[2] ?? 0) > 65535 ||
        (senderID != null && nguoiGui[1] !== String(senderID)) ||
        (!isGroup && nguoiGui[1] !== threadID)) {
      throw new TypeError("Đánh dấu đã nhận E2EE cần senderJID hợp lệ của thiết bị gửi.");
    }
    if (nguoiGui[1] === String(e2ee.thietBi.userId)) {
      throw new Error("Chỉ gửi xác nhận đã nhận E2EE cho tin nhắn nhận được.");
    }
    const diaChi = isGroup ? { from: jidDichE2EE(threadID, true), participant: senderJID } : { from: senderJID };
    e2ee.transport.signal.throwIfAborted();
    e2ee.gui({ tag: "receipt", attrs: diaChiTin({ id: messageID, ...diaChi }) });
  } else {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    const idNhom = docIDSo(threadID, "threadID");
    await phien.httpMessenger.post("https://www.facebook.com/ajax/mercury/delivery_receipts.php", {
      "message_ids[0]": messageID,
      [`thread_ids[${idNhom}][0]`]: messageID,
    }, signal, "markAsDelivered");
  }
  return { success: true, threadID, messageID };
});
