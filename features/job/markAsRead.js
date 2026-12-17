const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docTin, docDichE2EE, docTinE2EE,
  docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "markAsRead", 1, (job, dich) => {
  const { adapter, phien, options } = job;
  const tin = dich && typeof dich === "object" ? dich : null;
  const threadID = docID(tin ? tin.threadID : dich, "threadID");
  const messageID = tin ? docTin(tin).messageID :
    options.messageID == null ? undefined : docID(options.messageID, "messageID");
  const thongTin = messageID ? docTinE2EE(phien, messageID, tin, { ...options, threadID }) :
    docDichE2EE(phien, threadID, options);
  const { isGroup, isE2EE, senderID } = thongTin;
  if (thongTin.threadID != null && String(thongTin.threadID) !== threadID) {
    throw new TypeError("messageID không thuộc threadID đã truyền.");
  }
  if (laAdapter(adapter, "markAsRead")) {
    return goiJobAdapter(adapter, "markAsRead", [threadID], {
      ...options, messageID, isGroup, isE2EE, senderID, timestamp: options.timestamp ?? tin?.timestamp,
    });
  }

  const ketQua = { success: true, threadID, ...(messageID && { messageID }) };
  if (isE2EE) {
    if (!messageID) throw new TypeError("Đánh dấu đã xem E2EE cần messageID.");
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng.");
    if (senderID != null && String(senderID) === String(e2ee.thietBi.userId)) {
      throw new Error("Chỉ gửi xác nhận đã xem E2EE cho tin nhắn nhận được.");
    }
    const attrs = {
      id: messageID, to: jidDichE2EE(threadID, isGroup), type: "read", t: String(Math.floor(Date.now() / 1000)),
      ...(isGroup && { participant: jidDichE2EE(docID(senderID, "senderID"), false) }),
    };
    e2ee.transport.signal.throwIfAborted();
    e2ee.gui({ tag: "receipt", attrs });
    return ketQua;
  }

  const timestamp = docIDSo(options.timestamp ?? tin?.timestamp ?? Date.now(), "timestamp");
  return guiJobLightspeed(job, "21", threadID, {
    thread_id: JSON.rawJSON(docIDSo(threadID, "threadID")),
    last_read_watermark_ts: JSON.rawJSON(timestamp),
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
