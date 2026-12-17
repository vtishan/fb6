const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docKeyThread, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "muteThread", 2, (job, thread, muteSeconds = -1) => {
  const { adapter, phien, options } = job;
  if (!Number.isSafeInteger(muteSeconds) || muteSeconds < -1) {
    throw new TypeError("muteSeconds phải là số giây nguyên từ -1 trở lên.");
  }
  const muteUntil = muteSeconds > 0 ? Date.now() + 1000 * muteSeconds : muteSeconds;
  if (!Number.isSafeInteger(muteUntil)) throw new RangeError("Thời gian tắt thông báo vượt giới hạn.");

  const threadID = docID(thread, "threadID");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "muteThread")) {
    return goiJobAdapter(adapter, "muteThread", [threadID, muteSeconds], { ...options, isGroup, isE2EE });
  }

  const threadKey = docKeyThread(threadID, options);
  const ketQua = { success: true, threadID, muteUntil };
  return guiJobLightspeed(job, "144", threadKey, {
    thread_key: JSON.rawJSON(threadKey),
    mailbox_type: 0,
    mute_expire_time_ms: muteUntil,
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
