const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "removeUserFromGroup", 2, async (job, user, thread) => {
  const { adapter, phien, options, signal } = job;
  const userID = docIDSo(user, "userID");
  const threadID = docID(thread, "threadID");
  const { isE2EE } = docDichE2EE(phien, threadID, { ...options, isGroup: true });
  if (laAdapter(adapter, "removeUserFromGroup")) {
    return goiJobAdapter(adapter, "removeUserFromGroup", [userID, threadID], { ...options, isGroup: true, isE2EE });
  }

  const ketQua = { success: true, threadID, userID };
  if (isE2EE) {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    jidDichE2EE(threadID, true);
    if (userID === phien.userID) {
      const { data } = await phien.httpMessenger.graphql("E2EEMetadataMailboxLeaveGroupMutation", "25248874731435400",
        { input: { group_id: threadID } }, signal);
      if (data?.xfb_e2ee_metadata_mailbox_leave_group == null) throw new Error("Messenger chưa xác nhận rời nhóm E2EE.");
    } else {
      const { data } = await phien.httpMessenger.graphql("E2EEMetadataMailboxRemoveGroupParticipantsMutation", "25043279768674646",
        { input: { group_id: threadID, participants: [userID] } }, signal);
      if (data?.xfb_e2ee_metadata_mailbox_remove_group_participants?.success !== true) {
        throw new Error("Messenger từ chối xóa thành viên E2EE.");
      }
    }
    return ketQua;
  }
  return guiJobLightspeed(job, "140", "remove_participant_v2", {
    thread_id: JSON.rawJSON(docIDSo(threadID, "threadID")),
    contact_id: JSON.rawJSON(userID),
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
