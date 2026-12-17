const {
  taoThongTin,
  taoTin,
  ganDeCap,
  ganTraLoi,
  taoThuHoi,
} = require("../../../../shared/delta");
const { docLegacyMedia } = require("../../media/attachments/format");
const { docPayloadSuKien } = require("../../protocol/protobuf/events/decode");
const { wire } = require("../../protocol/protobuf/wire");
const { mauJidMessenger } = require("../../protocol/wap/stanza");
const { docDiaChi } = require("../events/identifiers");
const { docSuKienE2EE } = require("../events/format");
const { docTinApp } = require("./application");

const appType = wire.lookupType("MessageApplication");

function maTuJid(jid) {
  return mauJidMessenger.exec(jid ?? "")?.[1] ?? null;
}

function docTinE2EE({ context, version, message }, taiTep) {
  if (!message) return null;
  const { sender, id, timestamp, recipient, fromMe } = context;
  let { threadId, isGroup } = context;
  let text, quote, tinGoc, revoked, edited, reaction, bumped, attachments, album;
  if (version === "3") {
    const destination = message.protocol?.integral?.dsm?.destinationJid;
    if (!isGroup && destination) {
      const dich = docDiaChi(destination);
      if (recipient && dich.threadID !== threadId) return null;
      if (fromMe && !recipient && dich.threadID) ({ threadID: threadId, isGroup } = dich);
    }
    const content = message.payload?.applicationPayload?.payload;
    if (!content?.length) return null;
    const info = docPayloadSuKien(content);
    if (!info.appBytes)
      return docSuKienE2EE(taoThongTin(threadId, isGroup, sender.userId, id, timestamp), info);
    const { payload, metadata: meta } = appType.decode(info.appBytes);
    ({ text, revoked, edited, reaction, bumped, attachments } =
      docTinApp(payload, taiTep) ?? {});
    if (
      meta?.groupId &&
      meta.groupSize > 1 &&
      Object.hasOwn(meta, "groupIndex") &&
      meta.groupIndex < meta.groupSize
    ) {
      album = { id: meta.groupId, count: meta.groupSize, index: meta.groupIndex };
    }
    quote = meta?.quotedMessage;
    if (quote?.stanzaId) tinGoc = docTinApp(quote.payload, taiTep);
  } else {
    const deviceSent = message.deviceSentMessage;
    if (deviceSent && recipient && maTuJid(deviceSent.destinationJid) !== threadId) return null;
    const legacy = deviceSent?.message ?? message;
    let caption, mediaQuote;
    ({ attachments, text: caption, quote: mediaQuote } = docLegacyMedia(legacy, taiTep));
    if (Object.hasOwn(legacy, "conversation")) text = { text: legacy.conversation };
    else if (legacy.extendedText) text = { text: legacy.extendedText.text };
    else text = caption;
    quote = legacy.extendedText?.context ?? mediaQuote;
    if (quote?.stanzaId) {
      tinGoc = docLegacyMedia(quote.quoted, taiTep);
      tinGoc.text = {
        text:
          quote.quoted?.conversation || quote.quoted?.extendedText?.text || tinGoc.text?.text,
      };
    }
  }
  if (!revoked && !edited && !reaction && !bumped && !text && !attachments?.length) return null;
  const thongTin = taoThongTin(threadId, isGroup, sender.userId, id, timestamp);
  if (reaction || bumped) {
    const key = (reaction ?? bumped).key;
    if (
      !key?.id ||
      (reaction && (!Object.hasOwn(reaction, "text") || typeof reaction.text !== "string")) ||
      (isGroup && key.remoteJid !== `${threadId}@g.us`)
    ) {
      throw new Error("Messenger trả đích reaction hoặc bump E2EE không hợp lệ.");
    }
    if (reaction)
      return {
        ...thongTin,
        type: "message_reaction",
        messageID: key.id,
        stanzaID: id,
        userID: sender.userId,
        reaction: reaction.text,
      };
    return { ...thongTin, type: "message_bump", bumpedMessageID: key.id };
  }
  if (revoked) return taoThuHoi(thongTin, { messageID: revoked });
  if (edited) {
    const messageID = edited.key?.id;
    if (!messageID || typeof edited.message?.text !== "string") return null;
    text = edited.message;
    thongTin.messageID = messageID;
  }
  const body = text?.text ?? "";
  const mentions = {};
  for (const { jid, offset, length } of text?.mentions ?? []) {
    ganDeCap(mentions, body, maTuJid(jid), offset, length);
  }
  const tin = taoTin(thongTin, body, attachments, mentions);
  if (edited)
    return {
      ...tin,
      type: "message_edit",
      editTimestamp: String(edited.timestampMs ?? timestamp),
    };
  const senderJID = context.participant ?? context.from;
  if (senderJID) Object.defineProperty(tin, "senderJID", { value: senderJID });
  if (album) Object.defineProperty(tin, "_album", { value: album, enumerable: false });
  if (quote?.stanzaId)
    ganTraLoi(
      tin,
      { senderID: maTuJid(quote.participant), messageID: quote.stanzaId },
      tinGoc?.text?.text ?? "",
      tinGoc?.attachments,
    );
  return tin;
}

module.exports = { docTinE2EE };
