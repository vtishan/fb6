const { loaiKhung } = require("../../../shared/dgw/frames");
const { moPhienDgw, taoHeartbeatDgw } = require("../../../shared/dgw/socket");
const { moDongBo } = require("../sync");
const { taoPhatSuKien } = require("./publish");

const maThuong = 1000;
const maHetHan = 4001;

async function moLightspeed(
  cookie,
  thamSo,
  taoSocket,
  khiCoTin,
  { signal, onError },
  khoHopThu,
  daCongBo,
  metadataE2EE,
) {
  signal.throwIfAborted();
  const { socket: ketNoi, phien } = moPhienDgw(cookie, thamSo, taoSocket, signal, 10_000, () => {
    baoLoi(new Error("Timed out waiting for the first Lightspeed DGW pong."));
  });
  const { gui, close } = phien;
  const daDong = Promise.withResolvers();
  daDong.promise.catch(() => {});
  const phat = taoPhatSuKien(khiCoTin, { signal, onError }, khoHopThu);
  let loiDong;
  let dongBo;

  function baoLoi(loi, code = 4000) {
    loiDong = loi;
    phien.reject(loi);
    close(code);
  }

  const heartbeat = taoHeartbeatDgw(gui, {
    coTheGui: () => ketNoi.readyState === 1,
    khiHetHan() {
      if (ketNoi.readyState === 1) baoLoi(new Error("DGW keep-alive timed out."), maHetHan);
    },
    khiLoi: baoLoi,
    batDauKhiNhan: true,
  });

  phien.nghe({
    mo: heartbeat.mo,
    loiSocket: ({ message }) => baoLoi(new Error(message || "Lightspeed WebSocket failed.")),
    loiXuLy: baoLoi,
    huy: close,
    dong(code) {
      heartbeat.close();
      dongBo?.close();
      const loi = loiDong ?? new Error("Lightspeed WebSocket closed (code " + code + ").");
      phien.dung(signal.aborted ? signal.reason : loi);
      if (signal.aborted || (!loiDong && code === maThuong)) daDong.resolve();
      else daDong.reject(loi);
    },
    doc(byte) {
      heartbeat.nhan(byte);
      if (dongBo) {
        dongBo.docKhung(byte);
        return;
      }
      if (byte.length !== 1 || byte[0] !== loaiKhung.phanHoi) return;
      dongBo = moDongBo(
        ketNoi, gui, thamSo["x-dgw-appid"], phat, baoLoi, khoHopThu, metadataE2EE,
      );
      if (daCongBo) {
        daCongBo.then(() => {
          if (!signal.aborted && ketNoi.readyState === 1) dongBo.guiDongBo();
        }).catch(baoLoi);
      } else {
        dongBo.guiDongBo();
      }
      phien.sanSang();
    },
  });

  await phien.promise;
  return {
    chay: () => daDong.promise,
    close,
    tacVu: dongBo.tacVu,
    get daDongBo() { return dongBo.daDongBo; },
  };
}

module.exports = { moLightspeed };
