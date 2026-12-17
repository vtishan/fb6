const { randomUUID } = require("node:crypto");
const { laAdapter } = require("../models/job/adapter");
const { phatPayloadE2EE, jidKhoaTinE2EE } = require("../models/e2ee");
const { taoJob, goiJobAdapter, docTin, docIDSo, docTinE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");

const chuanEmoji = (value) => value === "❤\uFE0F" ? "❤" : value;

module.exports = (context) => taoJob(context, "setMessageReaction", 2, async (job, emoji, tinGoc) => {
  const { adapter, phien, options, signal } = job;
  if (emoji !== null && typeof emoji !== "string") throw new TypeError("emoji phải là chuỗi hoặc null.");
  if (emoji && !emoji.trim()) throw new TypeError("Cần emoji hoặc chuỗi rỗng để gỡ cảm xúc.");
  const reaction = emoji?.trim() ?? "";
  const { tin, messageID } = docTin(tinGoc);
  const { threadID, isE2EE, isGroup, senderID, senderJID } = docTinE2EE(phien, messageID, tin, options);
  if (laAdapter(adapter, "setMessageReaction")) {
    return goiJobAdapter(adapter, "setMessageReaction", [reaction, messageID], { ...options, threadID, isE2EE, isGroup, senderID });
  }

  const ketQua = { success: true, messageID, reaction, ...(threadID != null && { threadID: String(threadID) }) };
  if (isE2EE) {
    const e2ee = phien?.e2ee;
    if (!e2ee) throw new Error("Kết nối E2EE chưa sẵn sàng để thả cảm xúc.");
    const key = jidKhoaTinE2EE(e2ee, { messageID, threadID, isGroup, senderID, senderJID }, true);
    await phatPayloadE2EE(e2ee, { content: { reactionMessage: { key, text: reaction, senderTimestampMs: Date.now() } } }, {
      threadID, isGroup, signal, attrs: { type: "reaction" },
    });
    return ketQua;
  }

  const actor = docIDSo(phien?.userID ?? options.actorID, "actorID");
  if (threadID == null || (phien && !phien.coLightspeed && !phien.lightspeed)) {
    if (!phien?.httpMessenger) throw new Error("Cần threadID hoặc phiên HTTP Messenger để thả cảm xúc.");
    const clientMutationID = randomUUID();
    await phien.httpMessenger.post("https://www.facebook.com/webgraphql/mutation/", {
      doc_id: "1491398900900362", dpr: 1, variables: JSON.stringify({ data: {
        client_mutation_id: clientMutationID, actor_id: actor, message_id: messageID,
        action: reaction ? "ADD_REACTION" : "REMOVE_REACTION", reaction,
      } }),
    }, signal, "setMessageReaction");
    return { pending: true, messageID, reaction, clientMutationID };
  }

  return guiJobLightspeed(job, "29", `reaction:${messageID}`, {
    thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
    timestamp_ms: Date.now(), message_id: messageID, actor_id: JSON.rawJSON(actor), reaction,
    sync_group: docSyncGroup(options, phien, String(threadID)),
  }, xacNhanTacVu(ketQua, (lenh) => {
    if (docMa(lenh, 0) !== String(threadID)) return false;
    if (!reaction) return lenh[1] === "deleteReaction" && docMa(lenh, 1) === messageID && docMa(lenh, 2) === actor;
    return lenh[1] === "upsertReaction" && docMa(lenh, 2) === messageID && docMa(lenh, 3) === actor &&
      Number(thamSo(lenh, 5)) >= 80 && chuanEmoji(thamSo(lenh, 4)) === chuanEmoji(reaction);
  }));
});
