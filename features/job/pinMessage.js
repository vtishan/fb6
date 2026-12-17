const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docTin, docID, docKeyThread, docOTID, docSyncGroup, docTinE2EE, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");

module.exports = (context) => taoJob(context, "pinMessage", 1, (job, tinGoc) => {
  const { adapter, phien, options } = job;
  const { tin, messageID } = docTin(tinGoc);
  const { threadID: idNhom, isE2EE } = docTinE2EE(phien, messageID, tin, options);
  const threadID = docID(idNhom, "threadID");
  if (laAdapter(adapter, "pinMessage")) {
    return goiJobAdapter(adapter, "pinMessage", [messageID], { isGroup: true, ...options, threadID, isE2EE });
  }

  const timestamp_ms = Date.now();
  const threadKey = docKeyThread(threadID, options);
  const docKetQua = xacNhanTacVu({ success: true, messageID, threadID }, (lenh) => !isE2EE &&
    lenh[1] === "setPinnedMessage" && docMa(lenh, 0) === threadKey && docMa(lenh, 1) === messageID &&
    docMa(lenh, 2) === String(timestamp_ms) && String(thamSo(lenh, 3)) === "1");
  if (isE2EE) {
    return guiJobLightspeed(job, "1010", `e2ee_pin_msg_${timestamp_ms}`, {
      armadillo_thread_key: JSON.rawJSON(threadKey),
      offline_threading_id: docOTID(tin, options),
      timestamp_ms,
      sync_group: docSyncGroup(options, phien, threadID),
    }, docKetQua);
  }
  return guiJobLightspeed(job, "430", `pin_msg_v2_${threadID}`, {
    thread_key: JSON.rawJSON(threadKey),
    message_id: messageID,
    timestamp_ms,
  }, docKetQua);
});
