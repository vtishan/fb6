const { laAdapter } = require("../models/job/adapter");
const { phatPayloadE2EE, jidKhoaTinE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docTin, docTinE2EE, docIDSo, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { docPhanHoiGuiTin, kiemTraPhanHoi } = require("../models/lightspeed");
const { taoOfflineID } = require("../lightspeed/protocol/ids");

module.exports = (context) => taoJob(context, "bumpMessage", 1, async (job, tinGoc) => {
  const { adapter, phien, options, signal } = job;
  const { tin, messageID } = docTin(tinGoc);
  const dich = docTinE2EE(phien, messageID, tin, options);
  const { threadID, isE2EE, isGroup, senderID, senderJID } = dich;
  if (laAdapter(adapter, "bumpMessage")) {
    return goiJobAdapter(adapter, "bumpMessage", [messageID], { ...options, threadID, isE2EE, isGroup, senderID });
  }

  if (isE2EE) {
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng để nhắc lại tin nhắn.");
    const key = jidKhoaTinE2EE(e2ee, { messageID, threadID, isGroup, senderID, senderJID });
    const bumpMessageID = await phatPayloadE2EE(e2ee, { content: { bumpExistingMessage: { key } } }, {
      threadID, isGroup, signal, armadillo: true, attrs: { type: "text" },
    });
    return { success: true, threadID: String(threadID), messageID, bumpMessageID };
  }

  const id = docIDSo(threadID, "threadID");
  const otid = taoOfflineID();
  return guiJobLightspeed(job, "46", id, {
    thread_id: JSON.rawJSON(id), otid, source: 0, send_type: 1, sync_group: docSyncGroup(options),
    mark_thread_read: false, text: "",
    reply_metadata: { reply_source_id: messageID, reply_source_type: 1, reply_type: 1 },
  }, (goi, laPhanHoi, taskID) => {
    if (laPhanHoi) kiemTraPhanHoi(goi, taskID);
    const ketQua = docPhanHoiGuiTin(goi, laPhanHoi, id, otid);
    if (!ketQua) return;
    if (ketQua.pending) return { pending: true, threadID: id, messageID, offlineThreadingID: otid };
    return { success: true, threadID: id, messageID, bumpMessageID: ketQua.messageID };
  });
});
