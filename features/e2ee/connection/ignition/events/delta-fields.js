const { docOTID } = require("../../../../../shared/ids");

function idSo(value) {
  if (typeof value === "number" && !Number.isSafeInteger(value)) return null;
  return /^\d{1,20}$/.test(String(value ?? "")) ? String(value) : null;
}

const idThread = (delta) =>
  docOTID(delta.thread_fbid) ??
  docOTID(delta.thread_key) ??
  docOTID(delta.act_thread_id) ??
  docOTID(delta.participant_update_mode_transport_thread_fbid);
const maTin = (value) =>
  typeof value === "string" && /^mid\.\S{1,251}$/.test(value) ? value : docOTID(value);
const docDauTin = (delta) => ({
  messageID: maTin(delta.message_id) ?? maTin(delta.message?.message_id),
  timestamp:
    idSo(delta.timestamp_ms) ??
    idSo(delta.message?.timestamp_ms) ??
    idSo(
      delta.message?.content?.protobuf_stanzas?.top_level_protobuf_unencrypted
        ?.protobuf_timestamp_ms,
    ),
  senderID:
    docOTID(delta.actor_fbid) ??
    docOTID(delta.sender_fbid) ??
    docOTID(delta.sender_id) ??
    docOTID(delta.message?.sender_fbid),
  operationOfflineThreadingID:
    docOTID(delta.offline_threading_id) ?? docOTID(delta.message?.offline_threading_id),
});

const mang = (value) => (Array.isArray(value) ? value : []);
const ids = (value) => [...new Set(mang(value).map(docOTID).filter(Boolean))];
const tuyChinh = (delta, field) => delta[field]?.value ?? null;

module.exports = { idSo, idThread, maTin, docDauTin, mang, ids, tuyChinh };
