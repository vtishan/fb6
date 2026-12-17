const { laAdapter } = require("../models/job/adapter");
const { goiIq, jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docKeyThread, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");
const { dichThreadInfo } = require("./getThreadInfo");

module.exports = (context) => taoJob(context, "changeApprovalMode", 2, async (job, thread, enabled) => {
  const { adapter, phien, options, signal } = job;
  if (typeof enabled !== "boolean") throw new TypeError("enabled phải là boolean.");
  const threadID = docID(thread, "threadID");
  const fields = phien?.khoHopThu?.doc("thread", threadID);
  const { isE2EE, isGroup } = dichThreadInfo(phien, threadID, { ...options,
    isGroup: options.isGroup ?? fields?.isGroup ?? true }, fields);
  if (laAdapter(adapter, "changeApprovalMode")) {
    return goiJobAdapter(adapter, "changeApprovalMode", [threadID, enabled], { ...options, isGroup: true, isE2EE });
  }
  if (!isGroup) throw new Error("changeApprovalMode cần một nhóm Messenger.");
  if (options.threadKey != null) docKeyThread(threadID, options);

  const ketQua = { success: true, threadID, enabled };
  if (isE2EE) {
    if (!phien?.e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng.");
    await goiIq(phien.e2ee, "w:g2", [{
      tag: "membership_approval_mode",
      content: [{ tag: "group_join", attrs: { state: enabled ? "on" : "off" } }],
    }], signal, { type: "set", to: jidDichE2EE(threadID, true) });
    return ketQua;
  }
  return guiJobLightspeed(job, "28", "set_needs_admin_approval_for_new_participant", {
    thread_key: JSON.rawJSON(docKeyThread(threadID, options)),
    enabled,
    sync_group: docSyncGroup(options, phien, threadID),
  }, xacNhanTacVu(ketQua, (lenh) => ["updateThreadApprovalMode", "setNeedsAdminApprovalForNewParticipant"].includes(lenh[1]) &&
    docMa(lenh, 0) === threadID && thamSo(lenh, 1) === enabled));
});
