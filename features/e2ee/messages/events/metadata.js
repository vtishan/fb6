const { taoThongTin } = require("../../../../shared/delta");
const { docDiaChi } = require("./identifiers");
const { taoLogE2EE } = require("./log");

function docHanhDong(data) {
  const timestamp = data.actionTimestamp;
  const chat = data.chatAction;
  if (chat) {
    const thongTin = { timestamp, threadID: docDiaChi(chat.chatId).threadID };
    if (chat.chatArchive)
      return { ...thongTin, kind: "chat_archive_changed", ...chat.chatArchive };
    if (chat.chatDelete) return { ...thongTin, kind: "chat_deleted", ...chat.chatDelete };
    if (chat.chatRead) return { ...thongTin, kind: "chat_read_changed", ...chat.chatRead };
  }
  const tin = data.messageAction;
  if (tin)
    return {
      timestamp,
      kind: tin.messageDelete ? "message_deleted" : "message_action",
      targetID: tin.key?.id,
      threadID: docDiaChi(tin.key?.remoteJid).threadID,
    };
  const spectra = data.spectraAction;
  if (spectra)
    return {
      timestamp,
      kind: "message_moderation_changed",
      targetID: spectra.key?.id,
      action: spectra.actionType ?? "TAKEDOWN",
      threadID: docDiaChi(spectra.key?.remoteJid).threadID,
    };
  const tep = data.attachmentInterventionAction;
  if (tep)
    return {
      timestamp,
      kind: "attachment_intervention_changed",
      targetID: tep.messageKey?.id,
      interventionType: tep.interventionType,
      threadID: docDiaChi(tep.messageKey?.remoteJid).threadID,
    };
  return { ...data, kind: "unknown", timestamp };
}

function docChuyenMetadata(tin) {
  return (tin.logMessageData?.actions ?? []).flatMap(
    ({ kind, targetID, threadID, timestamp, read, archived, action, interventionType }) => {
      const thread = threadID ?? tin.threadID;
      if (!thread) return [];
      const chung = {
        ...taoThongTin(
          thread,
          thread === tin.threadID ? tin.isGroup : undefined,
          tin.senderID,
          null,
          timestamp ?? tin.timestamp,
        ),
        kind,
        isE2EE: true,
        encrypted: true,
        commandEligible: false,
        source: "signal_metadata",
      };
      if (kind === "chat_read_changed" && typeof read === "boolean")
        return [{ ...chung, type: read ? "mark_read" : "mark_unread", read }];
      if (kind === "chat_archive_changed" && typeof archived === "boolean")
        return [
          {
            ...chung,
            type: "change_thread_folder",
            folder: archived ? "ARCHIVED" : null,
            archived,
          },
        ];
      if (kind === "chat_deleted") return [{ ...chung, type: "thread_delete" }];
      if (!targetID) return [];
      if (kind === "message_deleted")
        return [{ ...chung, type: "message_self_delete", messageID: targetID, targetID }];
      if (kind === "message_moderation_changed" || kind === "attachment_intervention_changed") {
        return [
          {
            ...taoLogE2EE(chung, kind, "metadataSync", { targetID, action, interventionType }),
            targetID,
          },
        ];
      }
      return [];
    },
  );
}

module.exports = { docHanhDong, docChuyenMetadata };
