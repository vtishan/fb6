const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docIDSo, guiJobLightspeed } = require("../models/job");
const { docLenhPhanHoi, kiemTraPhanHoi } = require("../models/lightspeed");
const { taoOfflineID } = require("../lightspeed/protocol/ids");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");

module.exports = (context) => taoJob(context, "createThread", 1, async (job, users) => {
  const { adapter, phien, options, signal } = job;
  if (!Array.isArray(users)) throw new TypeError("userIDs phải là một mảng.");
  const userIDs = [...new Set(Array.from(users, (id) => docIDSo(id, "userID")))].filter((id) => id !== phien?.userID);
  if (!userIDs.length) throw new TypeError("Cần userID của thành viên khác để tạo nhóm.");
  const { name, isE2EE = Boolean(phien?.e2ee) } = options;
  if (name != null && (typeof name !== "string" || !name.trim())) throw new TypeError("Tên nhóm phải là chuỗi có nội dung.");
  if (typeof isE2EE !== "boolean") throw new TypeError("isE2EE phải là boolean.");
  if (laAdapter(adapter, "createThread")) {
    return goiJobAdapter(adapter, "createThread", [userIDs], { ...options, isE2EE, isGroup: true });
  }

  const clientThreadID = taoOfflineID();
  if (isE2EE) {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    const { data } = await phien.httpMessenger.graphql("E2EEMetadataMailboxCreateGroupThreadMutation", "26187274714208611", {
      input: {
        mailbox_type: "MESSENGER", optimistic_thread_fbid: clientThreadID,
        participant_add_mode: "OPEN", participants: userIDs, ...(name != null && { thread_name: name }),
      },
    }, signal);
    const nhom = data?.xfb_create_group_thread_through_mi;
    if (nhom?.success !== true || nhom.gid == null || (typeof nhom.gid === "number" && !Number.isSafeInteger(nhom.gid))) {
      throw new Error(`Messenger từ chối tạo nhóm E2EE${nhom?.exception_error_code ? ` (mã ${nhom.exception_error_code})` : ""}.`);
    }
    const threadID = String(nhom.gid);
    jidDichE2EE(threadID, true);
    phien.e2eeThreads.set(threadID, true);
    const participantIDs = (nhom.participants ?? []).filter((row) => row?.contact_id && row.is_addressable !== false)
      .map(({ contact_id }) => String(contact_id));
    return { success: true, threadID, name: name ?? null, isE2EE, userIDs, participantIDs };
  }

  const otid = taoOfflineID();
  return guiJobLightspeed(job, "130", clientThreadID, {
    participants: userIDs.map(JSON.rawJSON),
    ...(name != null && { thread_name: name }),
    send_payload: { thread_id: JSON.rawJSON(clientThreadID), otid, source: 0, send_type: 8 },
  }, (goi, laPhanHoi, taskID) => {
    if (laPhanHoi) kiemTraPhanHoi(goi, taskID);
    for (const dong of docLenhPhanHoi(goi)) {
      if (dong[1] === "markOptimisticMessageFailed" && docMa(dong, 0) === otid) {
        throw new Error(thamSo(dong, 1) || "Messenger từ chối tạo nhóm.");
      }
      let threadID;
      if (dong[1] === "replaceOptimisticThread" && docMa(dong, 0) === clientThreadID) threadID = docMa(dong, 1);
      else if (dong[1] === "deleteThenInsertThread" && docMa(dong, 48) === clientThreadID) threadID = docMa(dong, 7);
      if (threadID && threadID !== clientThreadID) return { success: true, threadID, name: name ?? null, isE2EE, userIDs };
    }
  });
});
