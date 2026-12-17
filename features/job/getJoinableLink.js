const { laAdapter } = require("../models/job/adapter");
const { goiIq, jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, taiChung, docID } = require("../models/job");
const { docLinkMoi } = require("../models/thread");
const { timNut } = require("../e2ee/protocol/wap/stanza");
const taoGetThreadInfo = require("./getThreadInfo");

module.exports = (context) => {
  const getThreadInfo = taoGetThreadInfo(context, true);
  return taoJob(context, "getJoinableLink", 1, async ({ adapter, phien, options, signal }, thread) => {
    const threadID = docID(thread, "threadID");
    const fields = phien?.khoHopThu?.doc("thread", threadID);
    const { isE2EE, isGroup } = taoGetThreadInfo.dichThreadInfo(phien, threadID, { ...options,
      isGroup: options.isGroup ?? fields?.isGroup ?? true }, fields);
    if (laAdapter(adapter, "getJoinableLink")) {
      return goiJobAdapter(adapter, "getJoinableLink", [threadID], { ...options, isE2EE, isGroup: true });
    }
    if (isE2EE && !isGroup) return null;
    if (!isE2EE) {
      const info = await getThreadInfo(threadID, { ...options, isE2EE: false, signal });
      if (!info.isGroup || !info.isE2EE || options.isE2EE === false) return info.isGroup ? docLinkMoi(info.joinableLink) : null;
    }

    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng.");
    const [link] = await taiChung(phien, e2ee, [threadID], async ([id], signalIQ) => {
      const goi = await goiIq(e2ee, "w:g2", [{ tag: "invite" }], signalIQ, { to: jidDichE2EE(id, true) });
      const invite = timNut(goi, "invite");
      return new Map([[id, docLinkMoi(invite?.attrs.url, invite?.attrs.code)]]);
    }, signal);
    return link;
  });
};
