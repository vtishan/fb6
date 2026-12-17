const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docID, docIDSo, docSyncGroup, docDichE2EE } = require("../models/job");
const { guiTacVuMotLan } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "sendTypingIndicator", 1, async (job, dich) => {
  const { adapter, phien, signal } = job;
  const options = { isGroup: true, ...job.options };
  const { isTyping = true } = options;
  if (typeof isTyping !== "boolean") throw new TypeError("isTyping phải là boolean.");
  const threadID = docID(dich, "threadID");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, options);
  if (laAdapter(adapter, "sendTypingIndicator")) {
    return goiJobAdapter(adapter, "sendTypingIndicator", [threadID], { ...options, isTyping, isGroup, isE2EE });
  }
  if (isE2EE) {
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng để gửi trạng thái đang nhập.");
    e2ee.transport.signal.throwIfAborted();
    e2ee.gui({
      tag: "chatstate", attrs: { to: jidDichE2EE(threadID, isGroup) },
      content: [{ tag: isTyping ? "composing" : "paused" }],
    });
  } else {
    if (!phien?.lightspeed) throw new Error("Kết nối Lightspeed chưa sẵn sàng để gửi trạng thái đang nhập.");
    const threadType = docIDSo(options.threadType ?? (isGroup ? 2 : 1), "threadType");
    guiTacVuMotLan(phien.lightspeed, "3", {
      thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
      is_group_thread: Number(isGroup),
      is_typing: Number(isTyping),
      attribution: 0,
      sync_group: docSyncGroup(options),
      thread_type: JSON.rawJSON(threadType),
    }, signal);
  }
  return { success: true, threadID, isTyping };
});
