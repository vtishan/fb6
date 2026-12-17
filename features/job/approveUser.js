const { laAdapter } = require("../models/job/adapter");
const { goiIq, jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docKeyThread, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");
const { timNut, mauJidMessenger } = require("../e2ee/protocol/wap/stanza");
const { dichThreadInfo } = require("./getThreadInfo");

module.exports = (context) => taoJob(context, "approveUser", 3, async (job, user, thread, approved) => {
  const { adapter, phien, options, signal } = job;
  if (typeof approved !== "boolean") throw new TypeError("approved phải là boolean.");
  const userID = docIDSo(user, "userID");
  const threadID = docID(thread, "threadID");
  const fields = phien?.khoHopThu?.doc("thread", threadID);
  const { isE2EE, isGroup } = dichThreadInfo(phien, threadID, { ...options,
    isGroup: options.isGroup ?? fields?.isGroup ?? true }, fields);
  if (laAdapter(adapter, "approveUser")) {
    return goiJobAdapter(adapter, "approveUser", [userID, threadID, approved], { ...options, isGroup: true, isE2EE });
  }
  if (!isGroup) throw new Error("approveUser cần một nhóm Messenger.");
  if (options.threadKey != null) docKeyThread(threadID, options);

  const ketQua = { success: true, threadID, userID, approved };
  if (isE2EE) {
    if (!phien?.e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng.");
    const tag = approved ? "approve" : "reject";
    const yeuCau = "membership_requests_action";
    const phanHoi = await goiIq(phien.e2ee, "w:g2", [{ tag: yeuCau, content: [{
      tag, content: [{ tag: "participant", attrs: { jid: jidDichE2EE(userID, false) } }],
    }] }], signal, { type: "set", to: jidDichE2EE(threadID, true) });
    const hanhDong = timNut(timNut(phanHoi, yeuCau) ?? {}, tag);
    const thanhVien = Array.isArray(hanhDong?.content) && hanhDong.content.find((nut) =>
      nut.tag === "participant" && mauJidMessenger.exec(nut.attrs.jid)?.[1] === userID);
    if (!thanhVien || (thanhVien.attrs.error && thanhVien.attrs.error !== "0")) {
      throw new Error("Messenger chưa xác nhận xử lý yêu cầu tham gia nhóm E2EE.");
    }
    return ketQua;
  }
  return guiJobLightspeed(job, "27", "respond_to_admin_approval_request", {
    thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
    contact_ids: [JSON.rawJSON(userID)],
    accepted: Number(approved),
  }, xacNhanTacVu(ketQua));
});
