const { docGiaoDich } = require("../protocol/payload");
const { ghiLenh } = require("./records");

function loiCursor(message) {
  return Object.assign(new Error(message), { code: "LS_CURSOR" });
}

function kiemTraCursor(tx, dau, lenh, resumeFrom, noiTiep, resumed) {
  const { group, cursor, previous } = dau;
  const current = tx.cursor(group);
  if (current && cursor === current && (previous !== current || !lenh.length)) return false;
  if (current && cursor !== current && tx.daApDungCursor(group, cursor)) return false;

  if (previous != null && previous !== current) {
    throw loiCursor("Cursor Lightspeed không nối tiếp dữ liệu SQLite.");
  }
  if (noiTiep && !resumed && previous !== resumeFrom) {
    throw loiCursor("Messenger không xác nhận cursor đã lưu.");
  }
  if (group === "1" && current && previous == null && cursor !== current) {
    throw loiCursor("Messenger đã đặt lại cursor Lightspeed.");
  }
  return true;
}

function luuGoiHopThu(kho, goi, phase, options) {
  return luuGiaoDich(kho, docGiaoDich(goi).batches, phase, options).resumed;
}

function luuGiaoDich(kho, batches, phase, {
  before, epoch, reset = false, resumeFrom, realtime = phase === "realtime",
} = {}) {
  const coCursorNoiTiep = resumeFrom && batches.some(({ dau }) => dau?.group === "1");
  const applied = [];
  if (!batches.length && !reset) return { resumed: false, applied };

  return kho.ghiGiaoDich((tx) => {
    if (epoch !== undefined && tx.epoch !== epoch) return { resumed: false, applied };
    let resumed = false;
    for (const batch of batches) {
      const { lenh, dau, complete } = batch;
      if (lenh.some((l) => l[1] === "handleSyncFailure")) {
        throw loiCursor("Messenger báo lỗi đồng bộ cursor Lightspeed (handleSyncFailure).");
      }
      if (dau?.resnapshot && phase !== "snapshot") {
        throw loiCursor("Messenger yêu cầu tải lại snapshot Lightspeed.");
      }
      const group = dau?.group;
      const nhomCursor = group === "1" || (group === "95" && phase === "e2ee-metadata");
      const giuCursor = nhomCursor && phase !== "mailbox-page" && phase !== "task";
      const noiTiep = group === "1" && coCursorNoiTiep;
      if (giuCursor && (complete !== true || typeof dau.cursor !== "string" || !dau.cursor)) {
        throw loiCursor("Giao dịch cursor Lightspeed chưa hoàn tất hoặc thiếu cursor.");
      }
      if (complete === false || (dau && !complete)) continue;
      if (giuCursor) {
        if (!kiemTraCursor(tx, dau, lenh, resumeFrom, noiTiep, resumed)) {
          resumed ||= noiTiep && dau.previous === resumeFrom;
          continue;
        }
        if (noiTiep && !resumed) {
          tx.batDauLaiPhamVi();
          resumed = true;
        }
        tx.ghiCursor(group, dau.cursor);
      }
      const nhomBanGhi = group ?? (phase === "realtime" ? "1" : undefined);
      applied.push({ ...batch, ...ghiLenh(tx, lenh, nhomBanGhi, realtime) });
    }
    if (coCursorNoiTiep && !resumed) throw loiCursor("Messenger không xác nhận cursor đã lưu.");
    return { resumed, applied };
  }, { before, reset });
}

module.exports = { luuGoiHopThu, luuGiaoDich };
