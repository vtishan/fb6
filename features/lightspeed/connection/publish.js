const { docTinLightspeed } = require("../events/format");
const { resetHopThu } = require("../events/threads/state");
const { luongCapNhat } = require("../sync/streams");

function taoPhatSuKien(khiCoTin, { signal, onError }, khoHopThu) {
  const trangThai = {};
  return (luong, payload, phase, batches, reset) => {
    if (reset) resetHopThu(trangThai);
    const cacTin = docTinLightspeed(payload, trangThai, phase, batches, khoHopThu);
    if (luong !== luongCapNhat || phase !== "realtime") return;

    for (const tin of cacTin) {
      if (signal.aborted) break;
      try {
        const tacVu = khiCoTin(tin);
        if (tacVu?.then) Promise.resolve(tacVu).catch(onError);
      } catch (loi) {
        onError(loi);
      }
    }
  };
}

module.exports = { taoPhatSuKien };
