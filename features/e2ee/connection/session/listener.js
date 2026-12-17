const { createAddress } = require("libsignal");
const { taoKhoLink } = require("../../media/links/store");
const { nhanTin } = require("../../messages/receive/listener");
const { taoMaIq } = require("../../protocol/wap/stanza");
const { moKhoSignal } = require("../../signal/store/storage");
const { layThietBi } = require("../device/registration");
const { layCauHinh, lamMoiCat } = require("./bootstrap");
const { layThanhVien } = require("./group-members");
const { moPhien } = require("./login");

async function chuanBiE2EE({ trang, phienMessenger, khiCoTin, options, taoSocket }) {
  const { userID, httpMessenger } = phienMessenger;
  const tuyChon = { ...options };
  // The public endpoint always authenticates against the bundle's root key.
  delete tuyChon.noise;
  tuyChon.signal.throwIfAborted();
  let cauHinh = layCauHinh(trang, userID);
  let doiCat = false;
  async function capNhatCat(batBuoc) {
    doiCat ||= Boolean(batBuoc);
    if (doiCat || cauHinh.catExpiresAt <= Date.now() / 1000) {
      cauHinh = await lamMoiCat(httpMessenger, cauHinh, tuyChon.signal);
      doiCat = false;
    }
  }
  await capNhatCat();
  const thietBi = await layThietBi(cauHinh, tuyChon);
  const device = Number(thietBi.wa_device_id) || 1;
  if (!Number.isSafeInteger(device) || device < 1 || device > 0xffff) {
    throw new TypeError("Thiết bị E2EE không có mã hợp lệ.");
  }
  const sender = createAddress(String(thietBi.userId), device);
  const kho = await moKhoSignal(thietBi, tuyChon);
  let khoLink;
  let taiMedia;
  tuyChon.taiTep = (tep, options, tepLuu) => {
    if (!taiMedia) throw new Error("Kết nối tải media E2EE chưa sẵn sàng.");
    return taiMedia(tep, options, tepLuu);
  };

  async function mo(loiCuoi) {
    khoLink ??= taoKhoLink();
    await capNhatCat(loiCuoi?.code === "E2EE_CAT_REJECTED");
    const moKetNoi = () => moPhien(cauHinh, thietBi, kho, taoSocket, tuyChon);
    let phien;
    try {
      phien = await moKetNoi();
    } catch (loi) {
      if (loi.code !== "E2EE_CAT_REJECTED") throw loi;
      await capNhatCat(true);
      phien = await moKetNoi();
    }
    taiMedia = phien.taiMedia;
    return {
      chay: () => nhanTin(phien, thietBi, kho, khoLink, khiCoTin, tuyChon),
      close() {
        taiMedia = undefined;
        phien.prekeys.close();
        phien.transport.close();
        return phien.taiMedia.choXong();
      },
      phat: {
        transport: phien.transport,
        gui: phien.gui,
        kho,
        thietBi,
        sender,
        taoMa: taoMaIq(),
        layThanhVien: (threadID, signal) =>
          layThanhVien(phienMessenger, threadID, signal),
      },
    };
  }
  return {
    mo,
    traCuu: { kho, sender },
    close: () => Promise.all([kho.close(), khoLink?.close()]),
  };
}

module.exports = { chuanBiE2EE };
