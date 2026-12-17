const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docTin, docID, docIDSo, docSyncGroup, docDichE2EE, docTinE2EE,
  guiJobLightspeed } = require("../models/job");
const { docPhanHoiGuiTin, kiemTraPhanHoi } = require("../models/lightspeed");
const { taoOfflineID } = require("../lightspeed/protocol/ids");

module.exports = (context) => taoJob(context, "forwardMessage", 2, (job, tinGoc, dich) => {
  const { adapter, phien, options } = job;
  const { tin, messageID } = docTin(tinGoc);
  const threadID = docID(dich, "threadID");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, options);
  const nguon = docTinE2EE(phien, messageID, tin, { threadID: options.sourceThreadID });
  if (laAdapter(adapter, "forwardMessage")) {
    return goiJobAdapter(adapter, "forwardMessage", [messageID, threadID], {
      ...options, isE2EE, isGroup, sourceThreadID: nguon.threadID,
    });
  }
  if (isE2EE || nguon.isE2EE) {
    throw new Error("Chuyển tiếp tin nhắn E2EE cần adapter hỗ trợ forwardMessage.");
  }

  const otid = taoOfflineID();
  return guiJobLightspeed(job, "46", threadID, {
    thread_id: JSON.rawJSON(docIDSo(threadID, "threadID")),
    otid,
    source: 65544, // MESSENGER_INBOX_FORWARD
    send_type: 5,
    sync_group: docSyncGroup(options),
    mark_thread_read: false,
    forwarded_msg_id: messageID,
    strip_forwarded_msg_caption: false,
  }, (goi, laPhanHoi, taskID) => {
    if (laPhanHoi) kiemTraPhanHoi(goi, taskID);
    return docPhanHoiGuiTin(goi, laPhanHoi, threadID, otid);
  });
});
