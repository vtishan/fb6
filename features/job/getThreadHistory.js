const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docIDSo, docThamSoTrang, docDichE2EE, taiChung } = require("../models/job");
const { lietKeTinE2EE } = require("../models/e2ee/session/messages");
const { docThongTinThread, docTrangThoiGian } = require("../models/thread");
const { taoTin, taoTep, taoThongTin, ganDeCap, ganTraLoi, taoThuHoi } = require("../../shared/delta");

const loaiTep = { MessageImage: "photo", MessageAnimatedImage: "animated_image", MessageVideo: "video",
  MessageAudio: "audio", MessageFile: "file" };

function docTep(tep) {
  const xem = tep.preview ?? tep.preview_image ?? tep.large_image ?? tep.thumbnail ?? tep.large_preview;
  return taoTep(loaiTep[tep.__typename] ?? "file", {
    ID: tep.legacy_attachment_id ?? tep.message_file_fbid ?? tep.id ?? null,
    filename: tep.filename, previewUrl: xem?.uri, previewWidth: xem?.width, previewHeight: xem?.height,
    url: tep.playable_url_quality_hd ?? tep.playable_url ?? tep.url ?? tep.animated_image?.uri ?? tep.large_preview?.uri ?? xem?.uri,
    width: tep.original_dimensions?.x ?? xem?.width, height: tep.original_dimensions?.y ?? xem?.height,
  });
}

function docTin(node, thread, choPhepReply = true) {
  if (!node?.message_id) return null;
  const sender = node.message_sender?.messaging_actor?.id ?? node.message_sender?.id;
  const info = taoThongTin(thread.threadID, thread.isGroup, sender == null ? null : String(sender),
    String(node.message_id), node.timestamp_precise == null ? null : String(node.timestamp_precise), thread.participantIDs);
  if (node.is_unsent === true || node.__typename === "UnsentMessage") return taoThuHoi(info);

  const body = node.message?.text ?? node.snippet ?? "";
  const mentions = {};
  for (const range of node.message?.ranges ?? []) {
    const id = range.entity?.id;
    const offset = Number(range.offset), length = Number(range.length);
    if (id != null && Number.isSafeInteger(offset) && offset >= 0 && Number.isSafeInteger(length) && length > 0) {
      ganDeCap(mentions, body, String(id), offset, length);
    }
  }
  const attachments = (node.blob_attachments ?? []).filter(Boolean).map(docTep);
  const sticker = node.sticker;
  if (sticker?.id) attachments.push(taoTep("sticker", { ID: String(sticker.id), url: sticker.url,
    width: sticker.width, height: sticker.height }));
  const share = node.extensible_attachment;
  if (share?.story_attachment) {
    const tep = taoTep("share", { ID: share.legacy_attachment_id, url: share.story_attachment.url });
    tep.title = share.story_attachment.title_with_entities?.text ?? null;
    tep.description = share.story_attachment.description?.text ?? null;
    attachments.push(tep);
  }
  const tin = taoTin(info, body, attachments, mentions);
  const goc = choPhepReply && docTin(node.replied_to_message?.message ?? node.replied_to_message, thread, false);
  if (goc?.messageID) ganTraLoi(tin, goc, goc.body ?? "", goc.attachments);
  return tin;
}

module.exports = (context) => taoJob(context, "getThreadHistory", 1, async ({ adapter, phien, options, signal }, thread) => {
  const threadID = docID(thread, "threadID");
  const trang = docThamSoTrang(options);
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "getThreadHistory")) {
    return goiJobAdapter(adapter, "getThreadHistory", [threadID], { ...options, ...trang, isE2EE, isGroup });
  }
  if (!phien) throw new Error("Phiên Messenger chưa sẵn sàng.");
  if (isE2EE) {
    const beforeID = options.beforeMessageID == null ? null : docID(options.beforeMessageID, "beforeMessageID");
    const { danhSach, nextTimestamp, nextID } = docTrangThoiGian(lietKeTinE2EE(phien, threadID), { ...trang, beforeID });
    return { messages: danhSach, nextTimestamp, nextMessageID: nextID, hasMore: nextTimestamp != null, source: "session" };
  }

  const soLuong = trang.limit + Number(trang.timestamp != null);
  const id = docIDSo(threadID, "threadID");
  const key = JSON.stringify([id, soLuong, trang.timestamp]);
  const [data] = await taiChung(phien, "thread-history", [key], async ([key], signalHTTP) => {
    const data = await phien.httpMessenger.graphqlBatch("MessengerGraphQLThreadFetcher", "1860982147341344", {
      id, message_limit: soLuong, load_messages: true, load_read_receipts: false, before: trang.timestamp,
    }, signalHTTP);
    return new Map([[key, data]]);
  }, signal);
  const node = data.message_thread;
  const thongTin = docThongTinThread(node);
  if (thongTin?.threadID !== threadID || !Array.isArray(node.messages?.nodes)) {
    throw new Error("Messenger không trả lịch sử của đoạn chat đã yêu cầu.");
  }
  const { nodes, page_info: phanTrang } = node.messages;
  const { danhSach, nextTimestamp } = docTrangThoiGian(nodes.map((tin) => docTin(tin, thongTin)), trang,
    phanTrang?.has_previous_page ?? (nodes.length >= soLuong));
  return { messages: danhSach, nextTimestamp, hasMore: nextTimestamp != null, source: "messenger" };
});
