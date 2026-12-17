const { laAdapter } = require("../models/job/adapter");
const { goiIq, jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docKeyThread } = require("../models/job");
const { taiTruongThread } = require("../models/thread");
const { timNut, mauJidMessenger } = require("../e2ee/protocol/wap/stanza");
const { dichThreadInfo } = require("./getThreadInfo");

module.exports = (context) => taoJob(context, "getJoinRequests", 1, async ({ adapter, phien, options, signal }, thread) => {
  const threadID = docID(thread, "threadID");
  const fields = phien?.khoHopThu?.doc("thread", threadID);
  const { isE2EE, isGroup } = dichThreadInfo(phien, threadID, { ...options,
    isGroup: options.isGroup ?? fields?.isGroup ?? true }, fields);
  if (laAdapter(adapter, "getJoinRequests")) {
    return goiJobAdapter(adapter, "getJoinRequests", [threadID], { ...options, isE2EE, isGroup });
  }
  if (!isGroup) throw new Error("getJoinRequests cần một nhóm Messenger.");
  if (options.threadKey != null) docKeyThread(threadID, options);

  if (isE2EE) {
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng để lấy yêu cầu tham gia.");
    const tag = "membership_approval_requests";
    const goi = await goiIq(e2ee, "w:g2", [{ tag }], signal, { to: jidDichE2EE(threadID, true) });
    const danhSach = timNut(goi, tag);
    if (!danhSach) throw new Error("Messenger không trả danh sách yêu cầu tham gia nhóm E2EE.");
    const rows = danhSach.content ?? [];
    if (!Array.isArray(rows) || rows.some((row) => row?.tag !== "membership_approval_request")) {
      throw new Error("Messenger trả hàng đợi phê duyệt E2EE sai định dạng.");
    }
    return rows.map(({ attrs }) => {
      const userID = mauJidMessenger.exec(attrs?.jid)?.[1];
      if (!userID) throw new Error("Messenger trả ID người yêu cầu tham gia nhóm E2EE không hợp lệ.");
      return { userID, threadID, name: null, inviterID: null, requestedAt: attrs.request_time ?? null,
        source: attrs.request_method ?? null };
    });
  }

  const node = await taiTruongThread(phien, threadID, signal);
  if (node.group_approval_queue === null) return [];
  if (!Array.isArray(node.group_approval_queue?.nodes)) throw new Error("Messenger không trả hàng đợi phê duyệt của nhóm.");
  if (node.group_approval_queue.page_info?.has_next_page) throw new Error("Messenger chỉ trả một phần hàng đợi phê duyệt.");
  return node.group_approval_queue.nodes.map((row) => ({
    userID: docIDSo(row?.requester?.id, "requester.id"), threadID, name: row.requester.name ?? null,
    inviterID: row.inviter?.id == null ? null : docIDSo(row.inviter.id, "inviter.id"),
    requestedAt: row.request_timestamp == null ? null : String(row.request_timestamp), source: row.request_source ?? null,
  }));
});
