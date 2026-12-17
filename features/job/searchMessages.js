const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docKeyThread, docThamSoTrang, docDichE2EE, guiJobLightspeed } = require("../models/job");
const { lietKeTinE2EE } = require("../models/e2ee/session/messages");
const { docTrangThoiGian } = require("../models/thread");
const { docLenhPhanHoi, kiemTraPhanHoi } = require("../models/lightspeed");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");
const { docJson } = require("../../shared/data");

module.exports = (context) => taoJob(context, "searchMessages", 2, (job, tuKhoa, thread) => {
  const { adapter, phien, options } = job;
  if (typeof tuKhoa !== "string" || !tuKhoa.trim()) throw new TypeError("Từ khóa tìm kiếm không được rỗng.");
  const query = tuKhoa.trim();
  const threadID = docID(thread, "threadID");
  const { cursor = null } = options;
  if (cursor != null && (typeof cursor !== "string" || !cursor.trim())) throw new TypeError("cursor phải là chuỗi có nội dung.");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "searchMessages")) {
    return goiJobAdapter(adapter, "searchMessages", [query, threadID], { ...options, cursor, isE2EE, isGroup });
  }
  if (isE2EE) {
    if (!phien) throw new Error("Phiên Messenger chưa sẵn sàng.");
    const moc = cursor == null ? [null, null] : docJson(cursor);
    if (!Array.isArray(moc) || moc.length !== 2) throw new TypeError("cursor E2EE phải lấy từ kết quả tìm kiếm trước.");
    const trang = docThamSoTrang({ limit: options.limit, timestamp: moc[0] });
    const beforeID = moc[1] == null ? null : docID(moc[1], "messageID trong cursor");
    const vanBan = query.normalize("NFC").toLowerCase();
    const trung = lietKeTinE2EE(phien, threadID).filter(({ body }) => body.normalize("NFC").toLowerCase().includes(vanBan));
    const { danhSach, nextTimestamp, nextID } = docTrangThoiGian(trung, { ...trang, beforeID });
    const nextCursor = nextTimestamp == null ? null : JSON.stringify([nextTimestamp, nextID]);
    return { messages: danhSach, nextCursor, hasMore: nextCursor != null, source: "session" };
  }

  const threadKey = docKeyThread(threadID, options);
  return guiJobLightspeed(job, "107", "message_search", {
    query, type: 2, thread_key: JSON.rawJSON(threadKey), next_page_cursor: cursor,
    client_caller_id: "msgr_search_web_in_conversation_message_search",
  }, (goi, laPhanHoi) => {
    if (!laPhanHoi) return;
    kiemTraPhanHoi(goi);
    const ketQua = new Map();
    let trangThai;
    for (const dong of docLenhPhanHoi(goi)) {
      if (thamSo(dong, 0) !== query) continue;
      if (dong[1] === "insertMessageSearchResult" && docMa(dong, 2) === threadKey) {
        const messageID = docMa(dong, 6);
        if (messageID) ketQua.set(messageID, {
          messageID, threadID, timestamp: docMa(dong, 7), body: thamSo(dong, 8) ?? "",
          senderName: thamSo(dong, 5) ?? null, senderPhotoUrl: thamSo(dong, 9) ?? null,
        });
      } else if (dong[1] === "updateMessageSearchQueryStatus" && docMa(dong, 5) === threadKey) {
        trangThai = dong;
      }
    }
    const trang = String(thamSo(trangThai, 2));
    if (trang === "3") throw new Error("Messenger báo tìm kiếm tin nhắn thất bại.");
    if (trang !== "2") return;
    const token = thamSo(trangThai, 4);
    const nextCursor = token ? String(token) : null;
    return { messages: [...ketQua.values()], nextCursor, hasMore: nextCursor != null, source: "messenger" };
  });
});
