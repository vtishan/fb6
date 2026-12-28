const { docJson } = require("../../../shared/data");
const { docKhungNhan, taoKhungGui } = require("../../../shared/dgw/frames");
const { coLoi, docGiaoDich, voiGoiDaDoc } = require("../protocol/payload");
const { luuGiaoDich } = require("../mailbox/transactions");
const { taoTacVu } = require("../tasks/pending");
const { taoDongBoMetadata } = require("./metadata");
const { taoTaiTrang } = require("./pagination/session");
const { taoDangKy } = require("./subscription");
const { luongSnapshot, luongCapNhat, luongHopThu } = require("./streams");

const loiDocGoi = "Unable to read the Lightspeed mailbox sync response.";

function moDongBo(ketNoi, guiKhung, maUngDung, phat, khiLoi, kho, metadataE2EE) {
  let daDong = false;
  let daYeuCauDongBo = false;

  function guiYeuCau(luong, type, noiDung, requestID) {
    guiKhung(taoKhungGui(maUngDung, luong, type, noiDung, requestID));
  }

  const trang = taoTaiTrang({ ketNoi, guiKhung, guiYeuCau, phat, kho });
  const dangKy = taoDangKy({
    ketNoi, guiKhung, guiYeuCau, phat, baoLoi, kho, trang,
    syncParams: metadataE2EE?.mailboxSyncParams,
  });
  const metadata = metadataE2EE
    ? taoDongBoMetadata({ guiKhung, phat, kho, metadata: metadataE2EE })
    : undefined;
  const tacVu = taoTacVu({
    ketNoi,
    guiKhung,
    guiYeuCau,
    luongHopThu,
    luongDatTruoc: metadata?.luongDatTruoc,
    kho,
  });

  function close(loi = new Error("Kết nối Lightspeed đã đóng.")) {
    if (daDong) return;
    daDong = true;
    trang.close();
    dangKy.close(loi);
    tacVu.close(loi);
  }

  function baoLoi(thongBao) {
    const loi = new Error(thongBao);
    close(loi);
    khiLoi(loi);
    return false;
  }

  function nhanRealtime(goi, batches, bytes) {
    if (coLoi(goi)) return baoLoi("Lightspeed mailbox update failed (code " + goi.error_code + ").");
    if (dangKy.dangNoiCursor) return dangKy.noiCursor(goi, batches);
    const applied = kho ? luuGiaoDich(kho, batches, "realtime").applied : batches;
    if (!applied.length) return;
    tacVu.nhanRealtime(goi);
    trang.duaRealtime(goi, applied, bytes);
  }

  function xuLyGoi(luong, goi, batches, bytes) {
    if (luong > luongHopThu) return tacVu.nhanPhanHoi(luong, goi, batches);
    const phanHoi = Number(goi.request_id) === luong + 1;
    if (phanHoi && luong === dangKy.luongCho) return dangKy.nhan(luong, goi, batches);
    if (luong === luongSnapshot) {
      const applied = kho && !coLoi(goi) ? luuGiaoDich(kho, batches, "snapshot").applied : batches;
      return phat(luong, goi, "snapshot", applied);
    }
    if (!trang.thuNhan(luong, goi, batches, phanHoi)) return nhanRealtime(goi, batches, bytes);
  }

  function nhanGoi(luong, json, bytes) {
    if (daDong) return false;
    if (metadata?.coLuong(luong)) return metadata.nhan(luong, json);
    if (luong === luongCapNhat && dangKy.luongCho === luongSnapshot) return false;
    if (luong === luongHopThu && !trang.dangMo) return false;
    const goi = docJson(json);
    if (!goi || typeof goi !== "object") {
      if (luong === dangKy.luongCho || luong === luongCapNhat) return baoLoi(loiDocGoi);
      return false;
    }
    const decoded = docGiaoDich(goi);
    return voiGoiDaDoc(goi, decoded, () => xuLyGoi(luong, goi, decoded.batches, bytes));
  }

  const docKhung = docKhungNhan(ketNoi, guiKhung, (luong, json, bytes) => {
    try {
      return nhanGoi(luong, json, bytes);
    } catch (loi) {
      if (loi.code === "LS_CURSOR" && dangKy.luongCho !== luongSnapshot) dangKy.taiLaiSnapshot();
      else baoLoi(loiDocGoi + " " + loi.message);
      return false;
    }
  });

  return {
    docKhung,
    get daDongBo() { return daDong ? undefined : dangKy.daDongBo; },
    guiDongBo() {
      if (daDong || daYeuCauDongBo) return;
      daYeuCauDongBo = true;
      dangKy.mo();
      metadata?.mo();
    },
    tacVu: tacVu.tacVu,
    close,
  };
}

module.exports = { luongCapNhat, moDongBo };
