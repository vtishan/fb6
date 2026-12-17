const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docIDSo, docKeyThread, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "changeNickname", 3, (job, nickname, thread, user) => {
  const { adapter, phien, options } = job;
  if (typeof nickname !== "string") throw new TypeError("nickname phải là chuỗi.");
  const threadID = docID(thread, "threadID");
  const userID = docIDSo(user ?? phien?.userID, "userID");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "changeNickname")) {
    return goiJobAdapter(adapter, "changeNickname", [nickname, threadID, userID], { ...options, isGroup, isE2EE });
  }

  const ketQua = { success: true, threadID, userID, nickname };
  return guiJobLightspeed(job, "44", "thread_participant_nickname", {
    thread_key: JSON.rawJSON(docKeyThread(threadID, options)),
    contact_id: JSON.rawJSON(userID),
    nickname,
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
