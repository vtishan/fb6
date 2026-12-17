const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "addUserToGroup", 2, async (job, user, thread) => {
  const { adapter, phien, options, signal } = job;
  const userID = docIDSo(user, "userID");
  const threadID = docID(thread, "threadID");
  const { isE2EE } = docDichE2EE(phien, threadID, { ...options, isGroup: true });
  if (laAdapter(adapter, "addUserToGroup")) {
    return goiJobAdapter(adapter, "addUserToGroup", [userID, threadID], { ...options, isGroup: true, isE2EE });
  }

  const ketQua = { success: true, threadID, userID };
  if (isE2EE) {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    jidDichE2EE(threadID, true);
    const { data } = await phien.httpMessenger.graphql("E2EEMetadataMailboxAddGroupParticipantsMutation", "25006925522305489",
      { input: { group_id: threadID, participants: [userID] } }, signal);
    if (data?.xfb_e2ee_metadata_mailbox_add_group_participants == null) {
      throw new Error("Messenger chưa xác nhận thêm thành viên E2EE.");
    }
    return ketQua;
  }
  return guiJobLightspeed(job, "23", threadID, {
    thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
    contact_ids: [JSON.rawJSON(userID)],
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
