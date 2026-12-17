const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "setTitle", 2, async (job, title, thread) => {
  const { adapter, phien, options, signal } = job;
  if (typeof title !== "string" || !title.trim()) throw new TypeError("Tên nhóm phải là chuỗi có nội dung.");
  const threadID = docID(thread, "threadID");
  const { isE2EE } = docDichE2EE(phien, threadID, { ...options, isGroup: true });
  if (laAdapter(adapter, "setTitle")) {
    return goiJobAdapter(adapter, "setTitle", [title, threadID], { ...options, isGroup: true, isE2EE });
  }

  const ketQua = { success: true, threadID, title };
  if (isE2EE) {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    jidDichE2EE(threadID, true);
    const { data } = await phien.httpMessenger.graphql("E2EEMetadataMailboxSetGroupSubjectMutation", "25456033884014560",
      { input: { group_id: threadID, subject: title } }, signal);
    if (data?.xfb_e2ee_metadata_mailbox_set_group_subject?.success !== true) {
      throw new Error("Messenger từ chối đổi tên nhóm E2EE.");
    }
    return ketQua;
  }

  const threadKey = docIDSo(threadID, "threadID");
  return guiJobLightspeed(job, "32", threadKey, {
    thread_key: JSON.rawJSON(threadKey),
    thread_name: title,
    sync_group: docSyncGroup(options),
    offline_threading_id: "",
  }, xacNhanTacVu(ketQua));
});
