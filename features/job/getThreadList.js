const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, taiChung, docIDSo, docThamSoTrang } = require("../models/job");
const { docThreadGraph, ghiThreadGraph, docThreadsKho } = require("../models/thread");
const { dauHopThu, moKhoHopThu } = require("../models/mailbox");
const { soDuong } = require("../../shared/data");

function docTrangThread(options) {
  const cursor = typeof options.timestamp === "string" && /^(\d+):(\d+)$/.exec(options.timestamp);
  const trang = docThamSoTrang(cursor ? { ...options, timestamp: cursor[1] } : options);
  const id = options.beforeThreadID ?? cursor?.[2];
  if (id == null || id === false) return trang;
  if (trang.timestamp == null) throw new TypeError("beforeThreadID cần đi kèm timestamp.");
  return { ...trang, beforeID: docIDSo(id, "beforeThreadID") };
}

async function taiTrang(phien, kho, folder, upper, limit, signal) {
  const before = kho.trangThai();
  const fallback = upper === dauHopThu ? null : upper;
  let previousCount = -1;
  for (let size = Math.min(100, Math.max(2, limit + 1)); ; size *= 2) {
    if (!phien.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    const data = await phien.httpMessenger.graphqlBatch("MessengerGraphQLThreadlistFetcher", "3426149104143726", {
      limit: size, before: fallback, tags: [folder], includeDeliveryReceipts: true, includeSeqID: false,
    }, signal);
    signal.throwIfAborted();
    const inbox = data.viewer?.message_threads;
    if (!Array.isArray(inbox?.nodes)) throw new Error("Messenger không trả danh sách đoạn chat.");
    const rows = inbox.nodes.map(docThreadGraph);
    if (rows.some((row) => !row || !soDuong(row.fields.timestamp))) throw new Error("Trang Messenger thiếu ID hoặc thời điểm hoạt động.");
    const inside = rows.filter((row) => Number(row.fields.timestamp) < upper);
    const more = inbox.page_info?.has_next_page ?? rows.length >= size;
    const oldest = inside.reduce((min, row) => Math.min(min, Number(row.fields.timestamp)), upper);
    // Mốc cuối của trang chưa chắc chứa đủ các đoạn chat cùng timestamp.
    const floor = more ? Math.min(upper, oldest + 1) : 0;
    if (floor < upper) {
      kho.ghiGiaoDich((tx) => {
        if (tx.epoch !== before.epoch) return;
        for (const row of inside) {
          row.fields.folder ??= folder;
          row.fields.isE2EE ||= folder === "E2EE_CUTOVER" || phien.e2eeThreads?.has(row.threadID) ||
            tx.doc("thread", row.threadID).isE2EE === true;
          ghiThreadGraph(tx, row, { listed: true });
        }
        tx.doiSoatTrang(folder, upper, floor, new Set(inside.map((row) => row.threadID)));
        tx.ghiTrang(folder, upper, floor);
      }, { before: before.revision });
      return;
    }
    if (rows.length <= previousCount || size > Number.MAX_SAFE_INTEGER / 2) {
      throw new Error("Messenger không trả đủ dữ liệu để phân trang các đoạn chat cùng thời điểm.");
    }
    previousCount = rows.length;
  }
}

module.exports = (context) => taoJob(context, "getThreadList", 0, async ({ adapter, phien, options, signal }) => {
  const { folder: folderOption = "INBOX", isGroup } = options;
  if (typeof folderOption !== "string" || !folderOption.trim()) throw new TypeError("folder phải là chuỗi có nội dung.");
  if (isGroup != null && typeof isGroup !== "boolean") throw new TypeError("isGroup phải là boolean.");
  if (laAdapter(adapter, "getThreadList")) {
    return goiJobAdapter(adapter, "getThreadList", [], { ...options, ...docThamSoTrang(options), folder: folderOption });
  }
  if (!phien) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
  const { limit, timestamp, beforeID } = docTrangThread(options);
  const folder = folderOption.trim().toUpperCase();
  const upper = timestamp == null ? dauHopThu : timestamp + Number(beforeID != null);
  const kho = phien.khoHopThu ?? moKhoHopThu(phien.userID ?? "", ":memory:");
  try {
    for (;;) {
      const floor = kho.docPhamVi(folder, upper, isGroup != null);
      const rows = kho.docTrang(folder, floor, timestamp, beforeID, isGroup, limit + 1);
      if (rows.length > limit || floor === 0) {
        const ids = rows.slice(0, limit).map(({ id }) => id);
        const threads = docThreadsKho(kho, ids).map((info) => ({
          ...info, isE2EE: info.isE2EE || folder === "E2EE_CUTOVER" || Boolean(phien.e2eeThreads?.has(info.threadID)),
        }));
        let nextTimestamp = null;
        if (rows.length > limit) {
          const last = threads.at(-1);
          nextTimestamp = rows[limit].activity === rows[limit - 1].activity ?
            `${last.timestamp}:${last.threadID}` : last.timestamp;
        }
        return { threads, nextTimestamp };
      }
      const key = [folder, floor].join(":");
      if (phien.khoHopThu) {
        await taiChung(phien, "thread-list", [key], async (_, signalHTTP) => {
          await taiTrang(phien, kho, folder, floor, limit, signalHTTP);
          return new Map();
        }, signal);
      } else {
        await taiTrang(phien, kho, folder, floor, limit, signal ?? AbortSignal.timeout(30_000));
      }
    }
  } finally {
    if (!phien.khoHopThu) kho.close();
  }
});
