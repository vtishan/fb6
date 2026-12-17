const { taoKhungDongLuong } = require("../../../../shared/dgw/frames");
const { taoDotSync } = require("../../protocol/ids");
const { coLoi } = require("../../protocol/payload");
const { luuGiaoDich } = require("../../mailbox/transactions");
const { luongCapNhat, luongHopThu, phienBanSync } = require("../streams");

const byteChoToiDa = 512 * 1024;
const goiChoToiDa = 128;
const khungDongTrang = taoKhungDongLuong(luongHopThu);

function taoTaiTrang({ ketNoi, guiKhung, guiYeuCau, phat, kho }) {
  let mocTaiTrang;
  let tasks;
  let henTaiTrang;
  let dangMoTrang = false;
  let goiChoTrang;
  let byteChoTrang = 0;
  let daPhatRealtime = false;

  function chuanBi(cacTacVu) {
    if (kho) {
      const { revision, epoch } = kho.trangThai();
      mocTaiTrang = { before: revision, epoch };
    }
    tasks = cacTacVu;
    if (tasks.length) goiChoTrang = [];
    daPhatRealtime = false;
  }

  function sauDangKy() {
    const cacTacVu = tasks;
    tasks = undefined;
    if (!cacTacVu?.length) return;
    return () => {
      henTaiTrang = setTimeout(xongTaiTrang, 5_000);
      dangMoTrang = true;
      guiYeuCau(luongHopThu, 3, {
        epoch_id: taoDotSync(),
        tasks: cacTacVu,
        version_id: phienBanSync,
      });
    };
  }

  function dongTrang() {
    if (!dangMoTrang) return;
    dangMoTrang = false;
    if (ketNoi.readyState === 1) guiKhung(khungDongTrang);
  }

  function phatRealtime(goi, batches) {
    daPhatRealtime = true;
    phat(luongCapNhat, goi, "realtime", batches);
  }

  function phatGoiCho() {
    const cacGoi = goiChoTrang;
    goiChoTrang = undefined;
    byteChoTrang = 0;
    if (!cacGoi) return;
    for (let i = 0; i < cacGoi.length; i++) {
      const { goi, batches } = cacGoi[i];
      cacGoi[i] = undefined;
      phatRealtime(goi, batches);
    }
  }

  function xongTaiTrang() {
    clearTimeout(henTaiTrang);
    henTaiTrang = undefined;
    dongTrang();
    phatGoiCho();
  }

  function thuNhan(luong, goi, batches, phanHoi) {
    const { sp } = goi;
    const coPhamVi = Array.isArray(sp) &&
      sp.includes("upsertInboxThreadsRange") &&
      sp.includes("updateThreadsRangesV2");
    const cursor = coPhamVi && dangMoTrang ? kho?.cursor("1") : undefined;
    const noiCursor = cursor && batches.some(({ dau }) =>
      dau?.group === "1" && dau.previous === cursor && dau.cursor !== cursor,
    );
    if (luong !== luongHopThu && (!coPhamVi || !dangMoTrang || noiCursor)) return false;

    if (!coLoi(goi)) {
      const applied = kho ? luuGiaoDich(kho, batches, "mailbox-page", mocTaiTrang).applied : batches;
      if (!daPhatRealtime) phat(luong, goi, "mailbox-page", applied);
      if (coPhamVi) phatGoiCho();
    } else if (luong === luongHopThu && phanHoi) {
      xongTaiTrang();
    }
    return true;
  }

  function duaRealtime(goi, batches, bytes) {
    if (goiChoTrang) {
      if (goiChoTrang.length < goiChoToiDa && byteChoTrang + bytes <= byteChoToiDa) {
        goiChoTrang.push({ goi, batches });
        byteChoTrang += bytes;
        return;
      }
      phatGoiCho();
    }
    phatRealtime(goi, batches);
  }

  function taiLaiSnapshot() {
    dongTrang();
    clearTimeout(henTaiTrang);
    henTaiTrang = undefined;
    phatGoiCho();
    tasks = undefined;
    mocTaiTrang = undefined;
  }

  function close() {
    clearTimeout(henTaiTrang);
    tasks = undefined;
    goiChoTrang = undefined;
    byteChoTrang = 0;
  }

  return {
    get dangMo() { return dangMoTrang; },
    chuanBi, sauDangKy, thuNhan, duaRealtime, taiLaiSnapshot, close,
  };
}

module.exports = { taoTaiTrang };
