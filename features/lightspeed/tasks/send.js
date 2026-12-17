const { taoKhungDongLuong } = require("../../../shared/dgw/frames");
const { taoDotSync } = require("../protocol/ids");

const phienBanTacVu = "40514970984817624"; // LSVersion trong d_code.

function moLuong(mailbox) {
  const { ketNoi, luongHopThu, luongDangDung } = mailbox;
  if (ketNoi.readyState !== 1) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");
  if (luongDangDung.size === 0xffff - luongHopThu) {
    throw new Error("Đã dùng hết luồng tác vụ Lightspeed.");
  }
  do {
    mailbox.luongTacVu = mailbox.luongTacVu === 0xffff ? luongHopThu + 1 : mailbox.luongTacVu + 1;
  } while (luongDangDung.has(mailbox.luongTacVu));
  const luong = mailbox.luongTacVu;
  luongDangDung.add(luong);
  return luong;
}

function dongLuong({ ketNoi, guiKhung, luongDangDung }, luong) {
  luongDangDung.delete(luong);
  if (ketNoi.readyState === 1) guiKhung(taoKhungDongLuong(luong));
}

function guiTacVuMotLan(mailbox, label, payload, signal) {
  signal?.throwIfAborted();
  const luong = moLuong(mailbox);
  try {
    mailbox.guiYeuCau(luong, 4, {
      label,
      payload: JSON.stringify(payload),
      version: phienBanTacVu,
    }, ++mailbox.maTacVu);
  } finally {
    dongLuong(mailbox, luong);
  }
}

async function guiTacVuLightspeed(mailbox, task, docKetQua, signal) {
  signal?.throwIfAborted();
  const { guiYeuCau, dangCho } = mailbox;
  const luong = moLuong(mailbox);
  const requestID = ++mailbox.maTacVu;
  const cho = Promise.withResolvers();
  const thatBai = (loi) => {
    dangCho.delete(requestID);
    cho.reject(loi);
  };
  const khiHuy = () => thatBai(signal.reason);
  const henGio = setTimeout(() => {
    thatBai(new Error("Hết thời gian chờ Messenger xác nhận tác vụ."));
  }, 30_000);
  henGio.unref();
  dangCho.set(requestID, {
    ...cho,
    requestID,
    luong,
    docKetQua,
    before: mailbox.kho?.trangThai().revision,
  });
  signal?.addEventListener("abort", khiHuy, { once: true });
  try {
    try {
      guiYeuCau(luong, 3, {
        epoch_id: taoDotSync(),
        tasks: [{ ...task, task_id: requestID }],
        version_id: phienBanTacVu,
      }, requestID);
    } catch (loi) {
      thatBai(loi);
    }
    return await cho.promise;
  } finally {
    clearTimeout(henGio);
    signal?.removeEventListener("abort", khiHuy);
    dangCho.delete(requestID);
    dongLuong(mailbox, luong);
  }
}

module.exports = { guiTacVuLightspeed, guiTacVuMotLan };
