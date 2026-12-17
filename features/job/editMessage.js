const { laAdapter } = require("../models/job/adapter");
const { phatPayloadE2EE, jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docTin, docTinE2EE, guiJobLightspeed } = require("../models/job");
const { docLenhPhanHoi, xacNhanTacVu } = require("../models/lightspeed");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");

module.exports = (context) => taoJob(context, "editMessage", 2, async (job, tinGoc, text) => {
  const { adapter, phien, options, signal } = job;
  const { tin, messageID } = docTin(tinGoc);
  if (typeof text !== "string" || !text.trim()) {
    throw new TypeError("Nội dung chỉnh sửa phải là chuỗi có văn bản.");
  }
  const { threadID, isGroup, isE2EE, senderID } = docTinE2EE(phien, messageID, tin, options);
  if (laAdapter(adapter, "editMessage")) {
    return goiJobAdapter(adapter, "editMessage", [messageID, text], { ...options, threadID, isGroup, isE2EE });
  }
  const ketQua = { success: true, messageID };
  if (isE2EE) {
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng để chỉnh sửa tin nhắn.");
    const userID = String(e2ee.thietBi.userId);
    if (senderID != null && String(senderID) !== userID) {
      throw new Error("Chỉ có thể chỉnh sửa tin nhắn E2EE do tài khoản này gửi.");
    }
    const key = {
      remoteJid: jidDichE2EE(threadID, isGroup), id: messageID, fromMe: true,
      ...(isGroup && { participant: `${userID}@msgr` }),
    };
    const payload = { content: { editMessage: { key, message: { text }, timestampMs: Date.now() } } };
    await phatPayloadE2EE(e2ee, payload, { threadID, isGroup, signal, attrs: { type: "text", edit: "1" } });
    return ketQua;
  }
  if (senderID != null && phien?.userID && String(senderID) !== phien.userID) {
    throw new Error("Chỉ có thể chỉnh sửa tin nhắn do tài khoản này gửi.");
  }
  const xacNhan = xacNhanTacVu(ketQua);
  return guiJobLightspeed(job, "742", "edit_message", { message_id: messageID, text }, (goi, laPhanHoi, taskID) => {
    let coBanSua = false;
    for (const lenh of docLenhPhanHoi(goi)) {
      if (lenh[1] !== "editMessage" || docMa(lenh, 0) !== messageID) continue;
      if (thamSo(lenh, 2) === text) return ketQua;
      coBanSua = true;
    }
    if (!coBanSua) return xacNhan(goi, laPhanHoi, taskID);
  });
});
