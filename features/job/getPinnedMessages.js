const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docKeyThread } = require("../models/job");
const { taiTruongThread } = require("../models/thread");
const { dichThreadInfo } = require("./getThreadInfo");

module.exports = (context) => taoJob(context, "getPinnedMessages", 1, async ({ adapter, phien, options, signal }, thread) => {
  const threadID = docID(thread, "threadID");
  const { isE2EE, isGroup } = dichThreadInfo(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "getPinnedMessages")) {
    return goiJobAdapter(adapter, "getPinnedMessages", [threadID], { ...options, isE2EE, isGroup });
  }

  const node = await taiTruongThread(phien, docKeyThread(threadID, options), signal);
  if (!Array.isArray(node.pinned_messages)) throw new Error("Messenger không trả danh sách tin nhắn đã ghim.");
  return node.pinned_messages.map((pin) => {
    if (typeof pin?.message_id !== "string" || !pin.message_id) throw new Error("Messenger trả tin nhắn đã ghim không hợp lệ.");
    const body = pin.message?.message?.text;
    return { messageID: pin.message_id, threadID, pinnedAt: pin.pinning_time == null ? null : String(pin.pinning_time),
      ...(typeof body === "string" && { body }) };
  });
});
