const { luuGiaoDich } = require("../mailbox/transactions");
const { coXacNhanTacVu, chiCoXacNhanTacVuKhac, kiemTraPhanHoi } = require("./responses");

function taoTacVu({ ketNoi, guiKhung, guiYeuCau, luongHopThu, luongDatTruoc, kho }) {
  const dangCho = new Map();
  const luongDangDung = new Set(luongDatTruoc);
  const tacVu = {
    ketNoi,
    guiKhung,
    guiYeuCau,
    luongHopThu,
    dangCho,
    luongDangDung,
    maTacVu: luongHopThu + 1,
    luongTacVu: luongHopThu,
    kho,
  };

  function nhan(yeuCau, goi, laPhanHoi, batches) {
    try {
      const taskID = laPhanHoi ? yeuCau.requestID : undefined;
      if (laPhanHoi) {
        kiemTraPhanHoi(goi, taskID);
        if (chiCoXacNhanTacVuKhac(goi, taskID)) return;
      }
      const ketQua = yeuCau.docKetQua(goi, laPhanHoi, taskID);
      if (laPhanHoi && kho && (ketQua?.success === true || coXacNhanTacVu(goi, taskID))) {
        luuGiaoDich(kho, batches, "task", { before: yeuCau.before });
      }
      if (ketQua) {
        dangCho.delete(yeuCau.requestID);
        yeuCau.resolve(ketQua);
      }
    } catch (loi) {
      dangCho.delete(yeuCau.requestID);
      yeuCau.reject(loi);
    }
  }

  return {
    tacVu,
    nhanPhanHoi(luong, goi, batches) {
      const id = goi.request_id;
      const requestID = typeof id === "string" && /^[1-9]\d*$/.test(id) ? Number(id) : id;
      const yeuCau = Number.isSafeInteger(requestID) && dangCho.get(requestID);
      if (yeuCau?.luong === luong) nhan(yeuCau, goi, true, batches);
    },
    nhanRealtime(goi) {
      for (const yeuCau of dangCho.values()) nhan(yeuCau, goi, false);
    },
    close(loi) {
      for (const yeuCau of dangCho.values()) yeuCau.reject(loi);
      dangCho.clear();
      luongDangDung.clear();
    },
  };
}

module.exports = { taoTacVu };
