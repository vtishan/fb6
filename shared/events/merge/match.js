const { docOTID } = require("../../ids");
const { docMaTinTheoOTID } = require("../../message-otid");

const doiCompanionMs = 5_000;
const loaiGhim = new Set(["message_pinned", "message_unpinned"]);

function noiDung(tin) {
  const data = tin.logMessageData ?? {};
  switch (tin.kind) {
    case "nickname_changed":
      return [data.participant_id, data.nickname];
    case "theme_changed":
      return [data.theme_id ?? null];
    case "quick_reaction_changed":
      return [data.thread_quick_reaction_emoji ?? null];
    case "thread_name_changed":
      return [data.name];
    case "group_image_changed":
      return [data.url ?? null];
    case "disappearing_setting_changed":
      return [data.ephemeral_duration == null ? null : String(data.ephemeral_duration)];
    case "limit_sharing_changed":
      return [data.sharingType];
    case "participant_added":
      return data.addedParticipants?.map((muc) => muc.userFbId).sort();
    case "participant_removed":
      return [...(data.leftParticipantFbIds ?? [data.leftParticipantFbId])].sort();
    case "admin_added":
    case "admin_removed":
      return [...(data.targetIDs ?? [data.TARGET_ID])].sort();
    case "participant_update_mode_changed":
      return [data.mode];
    case "join_approval_setting_changed":
      return [data.APPROVAL_MODE ?? null];
    case "thread_location_changed":
    case "chat_archive_changed":
      return [tin.folder];
    case "pinned_thread_changed":
      return [tin.isPinned];
    case "chat_read_changed":
    case "mark_read":
    case "mark_unread":
      return [tin.read];
    case "read_receipt":
      return tin.readWatermarkTimestampMs
        ? [tin.reader, tin.readWatermarkTimestampMs]
        : undefined;
    case "chat_deleted":
    case "thread_deleted":
      return [];
    default:
      return undefined;
  }
}

function mieuTa(tin, kho) {
  const {
    kind,
    rawType,
    threadID,
    source = "signal",
    messageID,
    operationOfflineThreadingID,
    timestamp,
    senderID,
  } = tin;
  if (!threadID || !kind) return;
  const ghim = loaiGhim.has(kind);
  const {
    pinned_message_id: message,
    pinned_message_otid: otid,
    created_timestamp_ms: pinTimestamp,
  } = tin.logMessageData ?? {};
  const target = message ?? (otid && docMaTinTheoOTID(kho, threadID, otid)) ?? null;
  const value = noiDung(tin);
  const family =
    {
      chat_archive_changed: "thread_location_changed",
      chat_deleted: "thread_deleted",
      chat_read_changed: tin.read ? "mark_read" : "mark_unread",
    }[kind] ?? kind;
  const id =
    tin.type === "event" &&
    !["wap", "lightspeed", "lightspeed_state_transition", "signal_metadata"].includes(source)
      ? messageID
      : null;
  return {
    ghim,
    kind: family,
    value,
    threadID,
    source: ghim && source === "lightspeed" ? rawType : source,
    id,
    operationOfflineThreadingID,
    senderID,
    timestamp: docOTID(timestamp),
    target,
    otid,
    pinTimestamp,
    readWatermark: tin.readWatermarkTimestampMs,
  };
}

function cungID(a, b) {
  return (
    (a.id && a.id === b.id) ||
    (a.operationOfflineThreadingID &&
      a.operationOfflineThreadingID === b.operationOfflineThreadingID)
  );
}

function ganNhau(a, b) {
  if (!a || !b) return true;
  const delta = BigInt(a) - BigInt(b);
  return delta <= BigInt(doiCompanionMs) && delta >= -BigInt(doiCompanionMs);
}

const coDichGhim = (part) => part.target || part.otid;

function cungThaoTac(a, b, weak, kho) {
  if (a.threadID !== b.threadID || a.kind !== b.kind) return false;
  if (a.ghim) {
    const target = (part) =>
      part.target ?? (part.otid && docMaTinTheoOTID(kho, part.threadID, part.otid));
    const x = target(a),
      y = target(b);
    if ((x && y && x !== y) || (a.otid && b.otid && a.otid !== b.otid)) return false;
    if (cungID(a, b)) return true;
    if (
      !weak ||
      !ganNhau(a.timestamp, b.timestamp) ||
      (a.pinTimestamp && b.pinTimestamp && a.pinTimestamp !== b.pinTimestamp)
    )
      return false;
    return (
      (x && x === y) ||
      (a.otid && a.otid === b.otid) ||
      (((!x && !a.otid) || (!y && !b.otid)) &&
        a.timestamp &&
        b.timestamp &&
        a.timestamp === b.timestamp)
    );
  }
  if (a.kind === "nickname_changed" && (a.value[0] !== b.value[0] || a.value[1] !== b.value[1]))
    return false;
  if (a.readWatermark && b.readWatermark && a.readWatermark !== b.readWatermark) return false;
  if (cungID(a, b)) return true;
  if (
    !weak ||
    !a.value ||
    !b.value ||
    !ganNhau(a.timestamp, b.timestamp) ||
    (a.senderID && b.senderID && a.senderID !== b.senderID)
  )
    return false;
  if (a.kind === "theme_changed" && !a.value[0]) return false;
  if (a.id?.startsWith("mid.") && b.id?.startsWith("mid.")) return false;
  const laState = (source) =>
    source === "ignition" ||
    source === "lightspeed_state_transition" ||
    source === "signal_metadata";
  const capAdmin =
    a.senderID && a.senderID === b.senderID && a.timestamp && a.timestamp === b.timestamp;
  if (!capAdmin && !laState(a.source) && !laState(b.source)) return false;
  return JSON.stringify(a.value) === JSON.stringify(b.value);
}

const nhomThuTu = (tin) =>
  JSON.stringify([tin.threadID, loaiGhim.has(tin.kind) ? "pin" : tin.kind]);

function sapXepSettings(pending, row) {
  const source = row.parts.find((part) => part.source === "ignition" && part.order);
  if (!source) return;
  const index = pending.indexOf(row);
  const [scope, seq, pos] = source.order;
  const group = nhomThuTu(row.tin);
  const destination = pending.findIndex(
    (item, i) =>
      i > index &&
      nhomThuTu(item.tin) === group &&
      item.parts.some(({ source, order }) => {
        if (source !== "ignition" || order?.[0] !== scope) return false;
        return BigInt(order[1]) < BigInt(seq) || (order[1] === seq && order[2] < pos);
      }),
  );
  if (destination > index) {
    pending.splice(index, 1);
    pending.splice(destination, 0, row);
  }
}

module.exports = {
  doiCompanionMs,
  loaiGhim,
  mieuTa,
  cungThaoTac,
  coDichGhim,
  nhomThuTu,
  sapXepSettings,
};
