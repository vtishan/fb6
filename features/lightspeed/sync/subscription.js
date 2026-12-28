const { taoKhungDongLuong } = require("../../../shared/dgw/frames");
const { taoDotSync } = require("../protocol/ids");
const { coLoi, docMa } = require("../protocol/payload");
const { luuGiaoDich } = require("../mailbox/transactions");
const { docPhanTrang } = require("./pagination/requests");
const { luongSnapshot, luongCapNhat, phienBanSync } = require("./streams");

const phienBan = JSON.rawJSON(phienBanSync);

function taoChoDongBo() {
  const cho = Promise.withResolvers();
  cho.promise.catch(() => {});
  return cho;
}

function coXacNhanThoiDiem(batches) {
  return batches.some(({ dau, lenh, complete }) => {
    if (dau || complete === false) return false;
    return lenh.some((thuTuc) =>
      thuTuc[1] === "updateLastSyncCompletedTimestampMsToNow" && docMa(thuTuc, 0) === "1",
    );
  });
}

function taoDangKy({ ketNoi, guiKhung, guiYeuCau, phat, baoLoi, kho, trang, syncParams = "{}" }) {
  let luongCho = luongSnapshot;
  let cursorKhoiDong = kho?.cursor("1");
  let daNoiCursor = false;
  let daNhanDangKy = false;
  let daXongDongBo = false;
  let daDongBo = taoChoDongBo();
  let henDongBo;

  function guiDongBo(cursor = null) {
    const banDau = cursor === null;
    const luong = banDau ? luongSnapshot : luongCapNhat;
    guiYeuCau(luong, banDau ? 1 : 2, {
      database: 1,
      epoch_id: banDau ? 0 : taoDotSync(),
      failure_count: null,
      last_applied_cursor: cursor,
      sync_params: banDau ? syncParams : null,
      version: phienBan,
    });
  }

  function choDangKy() {
    return setTimeout(() => {
      try {
        if (cursorKhoiDong && luongCho === luongCapNhat && ketNoi.readyState === 1) {
          return taiLaiSnapshot();
        }
        baoLoi("Timed out waiting for Lightspeed mailbox subscription.");
      } catch (error) {
        baoLoi(error.message);
      }
    }, 20_000);
  }

  function taiLaiSnapshot() {
    if (daXongDongBo) {
      daXongDongBo = false;
      daDongBo = taoChoDongBo();
    }
    trang.taiLaiSnapshot();
    cursorKhoiDong = undefined;
    daNoiCursor = false;
    daNhanDangKy = false;
    luongCho = luongSnapshot;
    guiKhung(taoKhungDongLuong(luongCapNhat));
    clearTimeout(henDongBo);
    henDongBo = choDangKy();
    guiDongBo();
    return false;
  }

  function nhanSnapshot(goi, batches) {
    const { cursor, tasks } = docPhanTrang(batches);
    if (!cursor) return baoLoi("Lightspeed did not return a mailbox sync cursor.");
    const applied = kho ? luuGiaoDich(kho, batches, "snapshot", { reset: true }).applied : batches;
    trang.chuanBi(tasks);
    luongCho = luongCapNhat;
    phat(luongSnapshot, goi, "snapshot", applied, true);
    return () => guiDongBo(cursor);
  }

  function xongDangKy() {
    clearTimeout(henDongBo);
    luongCho = null;
    if (!kho || kho.cursor("1")) {
      daXongDongBo = true;
      daDongBo.resolve();
    } else {
      daDongBo.reject(new Error("Lightspeed chưa xác nhận giao dịch đồng bộ hộp thư."));
    }
    return trang.sauDangKy();
  }

  function nhanDangKy(goi, batches) {
    const resumeFrom = daNoiCursor ? undefined : cursorKhoiDong;
    const result = kho ? luuGiaoDich(kho, batches, "subscription", { resumeFrom }) : undefined;
    daNoiCursor ||= result?.resumed ?? false;
    // Khi không có delta để phát lại, Messenger chỉ xác nhận thời điểm đồng bộ của nhóm.
    if (resumeFrom && kho?.cursor("1") === resumeFrom) {
      daNoiCursor ||= coXacNhanThoiDiem(batches);
    }
    daNhanDangKy = true;
    if (resumeFrom && !daNoiCursor) return;
    phat(luongCapNhat, goi, "subscription", result?.applied ?? batches);
    return xongDangKy();
  }

  function nhan(luong, goi, batches) {
    if (coLoi(goi)) {
      if (cursorKhoiDong) return taiLaiSnapshot();
      return baoLoi(`Lightspeed mailbox request failed (code ${goi.error_code}).`);
    }
    if (luong === luongSnapshot) return nhanSnapshot(goi, batches);
    return nhanDangKy(goi, batches);
  }

  function noiCursor(goi, batches) {
    const result = luuGiaoDich(kho, batches, "subscription", { resumeFrom: cursorKhoiDong });
    daNoiCursor = result.resumed;
    phat(luongCapNhat, goi, "subscription", result.applied);
    if (daNoiCursor && daNhanDangKy) return xongDangKy();
  }

  return {
    get luongCho() { return luongCho; },
    get daDongBo() { return daDongBo.promise; },
    get dangNoiCursor() { return cursorKhoiDong && luongCho === luongCapNhat && !daNoiCursor; },
    mo() {
      henDongBo = choDangKy();
      if (cursorKhoiDong) luongCho = luongCapNhat;
      guiDongBo(cursorKhoiDong);
    },
    close(loi) {
      clearTimeout(henDongBo);
      daDongBo.reject(loi);
    },
    nhan, noiCursor, taiLaiSnapshot,
  };
}

module.exports = { taoDangKy };
