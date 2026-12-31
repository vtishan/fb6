const { laAdapter, goiAdapter } = require("../models/job/adapter");
const { phatPayloadE2EE } = require("../models/e2ee");
const { guiTacVuLightspeed, docPhanHoiGuiTin } = require("../models/lightspeed");
const { kiemTraSignal, voiCallback } = require("../models/job/operation");
const { docID, docDichE2EE, docTinE2EE, docSyncGroup } = require("../models/job");
const { taoOfflineID } = require("../lightspeed/protocol/ids");

module.exports = (context) => function sendMessage(
  message, threadID, callbackHoacReply = null, replyHoacOptions = null, optionsCuoi = null, adapterCallback = null,
) {
  const adapter = context.choPhepAdapter && message && typeof message === "object" &&
    (typeof message.guiTacVu === "function" || laAdapter(message, "sendMessage")) ? message : null;
  if (adapter) {
    [message, threadID, callbackHoacReply, replyHoacOptions, optionsCuoi] =
      [threadID, callbackHoacReply, replyHoacOptions, optionsCuoi, adapterCallback];
  }

  let callback = typeof optionsCuoi === "function" ? optionsCuoi : undefined;
  let replyID = callbackHoacReply;
  let options = replyHoacOptions;
  if (typeof callbackHoacReply === "function") {
    callback = callbackHoacReply;
    replyID = replyHoacOptions;
    options = optionsCuoi;
  } else if (!adapter && typeof replyHoacOptions === "function") {
    callback = replyHoacOptions;
    options = optionsCuoi;
  } else if (!adapter && replyID == null &&
      ["string", "number", "bigint"].includes(typeof replyHoacOptions)) {
    replyID = replyHoacOptions;
    options = optionsCuoi;
  } else if (!adapter && optionsCuoi && typeof optionsCuoi === "object" &&
      (!options || typeof options !== "object")) {
    options = optionsCuoi;
  }

  try {
    const phien = adapter ? null : context.layPhien();
    if (!adapter && !phien) throw new Error("Chưa mở phiên Messenger để gửi tin nhắn.");
    if (replyID && typeof replyID === "object") {
      options = { ...replyID, ...(optionsCuoi && typeof optionsCuoi === "object" && optionsCuoi) };
      replyID = options.replyToMessageID ?? options.messageID ?? null;
    }
    if (typeof replyID === "boolean") {
      options = { ...options, isGroup: replyID };
      replyID = null;
    }
    if (typeof options === "boolean") options = { isGroup: options };
    options = options && typeof options === "object" ? { ...options } : {};
    replyID = replyID == null ? null : docID(replyID, "replyToMessageID");
    threadID = docID(threadID, "threadID");
    const signalJob = kiemTraSignal(options.signal);
    const signalPhien = phien?.signal;
    const signal = signalJob && signalPhien ? AbortSignal.any([signalJob, signalPhien]) : signalJob ?? signalPhien;
    signal?.throwIfAborted();
    if (typeof message === "string") {
      if (!message.length) throw new TypeError("message không được rỗng.");
    } else if (!message || typeof message !== "object" || Array.isArray(message)) {
      throw new TypeError("message phải là chuỗi hoặc object nội dung Messenger.");
    }
    const text = typeof message === "string" ? message : message.body ?? message.text;
    if (text != null && typeof text !== "string") throw new TypeError("message.body phải là chuỗi.");

    const { lightspeed, e2ee } = phien ?? {};
    const dich = docDichE2EE(phien, threadID, { ...options, isE2EE: options.isE2EE === true ? true : undefined });
    if (phien && options.isE2EE === false && dich.isE2EE) throw new Error("Đích gửi đã được nhận diện là E2EE.");
    const dungE2EE = phien && dich.isE2EE;
    const tinTraLoi = phien && replyID
      ? docTinE2EE(phien, replyID, null, { threadID, isE2EE: dungE2EE, isGroup: dich.isGroup })
      : null;
    if (dungE2EE) {
      if (!e2ee) throw new Error("Phiên này chưa hỗ trợ gửi tin nhắn E2EE.");
      if (!text?.length || message.attachment != null || message.url != null ||
          message.location != null || message.sticker != null) {
        throw new TypeError("E2EE hiện chỉ hỗ trợ tin nhắn văn bản.");
      }
      const mentions = [];
      if (Array.isArray(message.mentions)) {
        for (const mention of message.mentions) {
          const id = mention?.id ?? mention?.userID ?? mention?.uid;
          const tag = typeof mention?.tag === "string" ? mention.tag : "";
          const offsetInput = Number(mention?.offset ?? mention?.fromIndex ?? mention?.index);
          const offset = Number.isSafeInteger(offsetInput) ? offsetInput : text.indexOf(tag);
          if (id == null || !tag || offset < 0 || text.slice(offset, offset + tag.length) !== tag) continue;
          mentions.push({ jid: `${id}@msgr`, offset, length: tag.length });
        }
      }
      const { isGroup } = dich;
      const payload = { content: { messageText: { text, ...(mentions.length && { mentions }) } } };
      const replyParticipant = tinTraLoi?.senderID ?? (!isGroup ? threadID : null);
      const metadata = replyID ? { quotedMessage: {
        stanzaId: replyID, ...(replyParticipant && { participant: `${replyParticipant}@msgr` }),
      } } : undefined;
      const promise = phatPayloadE2EE(e2ee, payload, {
        threadID, isGroup, signal: signal ?? phien.signal, metadata, attrs: { type: "text" },
        luuTheoMa: { nhom: "tinDaGuiE2EE", giaTri: { threadID, isGroup, senderID: phien.userID } },
      }).then((messageID) => ({ messageID, threadID }));
      return voiCallback(promise, callback);
    }

    if (!text?.length && message.attachment == null && message.sticker == null &&
        message.url == null && message.location == null) {
      throw new TypeError("message phải có body, attachment, sticker, url hoặc location.");
    }
    if (adapter && typeof adapter.guiTacVu !== "function") {
      const phuongAn = { ...options, isGroup: Boolean(options.isGroup) };
      const promise = goiAdapter(adapter, "sendMessage", [message, threadID, replyID, phuongAn],
        phuongAn, 2, "Thao tác gửi tin nhắn đã bị hủy.").then((ketQua) => {
        if (["string", "number", "bigint"].includes(typeof ketQua)) return { messageID: String(ketQua) };
        if (!ketQua || typeof ketQua !== "object" || ketQua.messageID != null) return ketQua;
        const messageID = ketQua.messageId ?? ketQua.message_id ?? ketQua.mid ?? ketQua.id;
        return messageID == null ? ketQua : { ...ketQua, messageID: String(messageID) };
      });
      return voiCallback(promise, callback);
    }

    if (!lightspeed && !adapter) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");
    if (options.isE2EE) throw new Error("Phiên này chưa hỗ trợ gửi tin nhắn E2EE.");
    if (!/^[1-9]\d{0,18}$/.test(threadID) || BigInt(threadID) > 0x7fff_ffff_ffff_ffffn) {
      throw new TypeError("threadID Lightspeed phải là số nguyên dương 64 bit.");
    }
    if (!text?.length || (typeof message === "object" &&
        Object.keys(message).some((ten) => ten !== "body" && ten !== "text" && ten !== "mentions"))) {
      throw new TypeError("Gửi qua phiên Lightspeed hỗ trợ tin nhắn văn bản (body, text, mentions).");
    }
    const mentionIds = [];
    const mentionOffsets = [];
    const mentionLengths = [];
    const mentionTypes = [];
    if (message && typeof message === "object" && Array.isArray(message.mentions)) {
      for (const mention of message.mentions) {
        const id = mention?.id ?? mention?.userID ?? mention?.uid;
        const tag = typeof mention?.tag === "string" ? mention.tag : "";
        const offsetInput = Number(mention?.offset ?? mention?.fromIndex ?? mention?.index);
        const offset = Number.isSafeInteger(offsetInput) ? offsetInput : text.indexOf(tag);
        if (id == null || !/^[1-9]\d*$/.test(String(id)) || !tag || offset < 0) continue;
        if (text.slice(offset, offset + tag.length) !== tag) continue;
        mentionIds.push(String(id));
        mentionOffsets.push(String(offset));
        mentionLengths.push(String(tag.length));
        mentionTypes.push("p");
      }
    }
    const syncGroup = docSyncGroup(options, phien, threadID);
    // LSTaskSerializerSendMessageV2 và LSCreateOfflineThreadingID trong d_code.
    const otid = taoOfflineID();
    const task = {
      label: "46",
      queue_name: threadID,
      payload: JSON.stringify({
        thread_id: JSON.rawJSON(threadID),
        otid,
        source: 0,
        send_type: 1,
        sync_group: syncGroup,
        mark_thread_read: false,
        text,
        ...(mentionIds.length && {
          mention_data: {
            mention_ids: mentionIds.join(","),
            mention_offsets: mentionOffsets.join(","),
            mention_lengths: mentionLengths.join(","),
            mention_types: mentionTypes.join(","),
          },
        }),
        ...(replyID && { reply_metadata: { reply_source_id: replyID, reply_source_type: 1, reply_type: 0 } }),
      }),
    };
    const gui = adapter ? adapter.guiTacVu.bind(adapter) : guiTacVuLightspeed.bind(null, lightspeed);
    const promise = Promise.resolve(gui(task, (goi, laPhanHoi) => docPhanHoiGuiTin(goi, laPhanHoi, threadID, otid), signal));
    return voiCallback(promise, callback);
  } catch (loi) {
    return voiCallback(Promise.reject(loi), callback);
  }
};
