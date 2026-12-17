const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docKeyThread, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "changeThreadEmoji", 2, (job, emoji, thread) => {
  const { adapter, phien, options } = job;
  if (typeof emoji !== "string") throw new TypeError("emoji phải là chuỗi.");
  emoji = emoji.trim();
  const threadID = docID(thread, "threadID");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "changeThreadEmoji")) {
    return goiJobAdapter(adapter, "changeThreadEmoji", [emoji, threadID], { ...options, isGroup, isE2EE });
  }

  const ketQua = { success: true, threadID, emoji };
  return guiJobLightspeed(job, "100003", "thread_quick_reaction", {
    thread_key: JSON.rawJSON(docKeyThread(threadID, options)),
    custom_emoji: emoji,
    avatar_sticker_instruction_key_id: null,
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
