const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docDichE2EE, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "changeAdminStatus", 3, async (job, user, thread, isAdmin) => {
  const { adapter, phien, options, signal } = job;
  if (typeof isAdmin !== "boolean") throw new TypeError("isAdmin phải là boolean.");
  const userID = docIDSo(user, "userID");
  const threadID = docID(thread, "threadID");
  const { isE2EE } = docDichE2EE(phien, threadID, { ...options, isGroup: true });
  if (laAdapter(adapter, "changeAdminStatus")) {
    return goiJobAdapter(adapter, "changeAdminStatus", [userID, threadID, isAdmin], { ...options, isGroup: true, isE2EE });
  }

  const ketQua = { success: true, threadID, userID, isAdmin };
  if (isE2EE) {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    jidDichE2EE(threadID, true);
    const ten = isAdmin ? "E2EEMetadataMailboxPromoteGroupParticipantsMutation" : "E2EEMetadataMailboxDemoteGroupParticipantsMutation";
    const docID = isAdmin ? "25059194933691009" : "32270165582627052";
    const field = isAdmin ? "xfb_e2ee_metadata_mailbox_promote_group_participants" :
      "xfb_e2ee_metadata_mailbox_demote_group_participants";
    const { data } = await phien.httpMessenger.graphql(ten, docID,
      { input: { group_id: threadID, participants: [userID] } }, signal);
    if (data?.[field]?.success !== true) throw new Error("Messenger từ chối thay đổi quyền quản trị viên E2EE.");
    return ketQua;
  }
  return guiJobLightspeed(job, "25", "admin_status", {
    thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
    contact_id: JSON.rawJSON(userID),
    is_admin: Number(isAdmin),
  }, xacNhanTacVu(ketQua));
});
