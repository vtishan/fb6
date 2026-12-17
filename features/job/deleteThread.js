const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docKeyThread, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");
const { docMa } = require("../lightspeed/protocol/payload");
const { dichThreadInfo } = require("./getThreadInfo");

module.exports = (context) => taoJob(context, "deleteThread", 1, async (job, thread) => {
  const { adapter, phien, options } = job;
  const threadID = docID(thread, "threadID");
  const { isE2EE, isGroup } = dichThreadInfo(phien, threadID, options);
  if (laAdapter(adapter, "deleteThread")) {
    return goiJobAdapter(adapter, "deleteThread", [threadID], { ...options, isE2EE, isGroup });
  }

  const threadKey = docKeyThread(threadID, options);
  const cachedMessages = phien?.e2eeMessages;
  const cu = cachedMessages && [...cachedMessages].filter(([, tin]) => String(tin.threadID) === threadID);
  const ketQua = await guiJobLightspeed(job, "146", threadKey, {
    thread_key: JSON.rawJSON(threadKey), remove_type: 0, sync_group: docSyncGroup(options, phien, threadID), offline_threading_id: "",
  }, xacNhanTacVu({ success: true, threadID }, (lenh) => lenh[1] === "deleteThread" && docMa(lenh, 0) === threadKey));
  for (const [id, tin] of cu ?? []) {
    if (cachedMessages.get(id) === tin) cachedMessages.delete(id);
  }
  return isE2EE ? { pending: true, threadID, mailboxDeleted: true } : ketQua;
});
