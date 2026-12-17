const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docDichE2EE, docID, docIDSo, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "votePoll", 3, (job, dich, id, luaChon) => {
  const { adapter, phien, options } = job;
  const threadID = docID(dich, "threadID");
  const pollID = docID(id, "pollID");
  const optionIDs = [...new Set(Array.from(Array.isArray(luaChon) ? luaChon : [luaChon], (id) => docID(id, "optionID")))];
  const { isE2EE } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "votePoll")) {
    return goiJobAdapter(adapter, "votePoll", [threadID, pollID, optionIDs], { ...options, isE2EE, isGroup: true });
  }
  return guiJobLightspeed(job, "164", "poll_update", {
    thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
    poll_id: JSON.rawJSON(docIDSo(pollID, "pollID")),
    added_options: [],
    selected_options: optionIDs.map((id) => JSON.rawJSON(docIDSo(id, "optionID"))),
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu({ success: true, threadID, pollID, optionIDs }));
});
