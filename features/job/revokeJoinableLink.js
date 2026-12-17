const { laAdapter } = require("../models/job/adapter");
const { goiIq, jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docDichE2EE } = require("../models/job");
const { docLinkMoi } = require("../models/thread");
const { timNut } = require("../e2ee/protocol/wap/stanza");

module.exports = (context) => taoJob(context, "revokeJoinableLink", 1, async ({ adapter, phien, options, signal }, thread) => {
  const threadID = docID(thread, "threadID");
  const { isE2EE } = docDichE2EE(phien, threadID, { ...options, isGroup: true });
  if (laAdapter(adapter, "revokeJoinableLink")) {
    return goiJobAdapter(adapter, "revokeJoinableLink", [threadID], { ...options, isE2EE, isGroup: true });
  }
  if (!isE2EE) throw new Error("Đặt lại link mời của nhóm thường cần adapter hỗ trợ revokeJoinableLink.");
  if (!phien?.e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng.");
  const goi = await goiIq(phien.e2ee, "w:g2", [{ tag: "invite" }], signal,
    { type: "set", to: jidDichE2EE(threadID, true) });
  const invite = timNut(goi, "invite");
  const link = docLinkMoi(invite?.attrs.url, invite?.attrs.code);
  if (!link) throw new Error("Messenger không trả link mời mới.");
  return link;
});
