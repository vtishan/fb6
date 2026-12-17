const { taoPhienSocket } = require("../../../../shared/socket");
const { maHoaDangNhap } = require("../../protocol/protobuf/login");
const { PROLOGUE, taoDocKhung, taoKhung } = require("../../protocol/wap/frames");
const { moBatTay } = require("./noise/handshake");

const urlE2EE = "wss://web-chat-e2ee.facebook.com/ws/chat";
const dauEdge = Buffer.of(0x45, 0x44, 0, 1); // ED, phiên bản 1
const gioiHanByte = 8 * 1024 * 1024;
const gioiHanKhung = 256;

async function moTransportE2EE(cauHinh, thietBi, taoSocket, options = {}) {
  const { signal, handshakeTimeoutMs = 15_000, noise, chungChi, edgeInfo, docFrame } = options;
  signal?.throwIfAborted();
  if (cauHinh.catExpiresAt <= Date.now() / 1000) {
    throw new Error("CAT đã hết hạn trước khi mở socket E2EE.");
  }
  const payload = maHoaDangNhap(cauHinh, thietBi, options);
  let batTay = moBatTay(payload, Buffer.from(thietBi.authKey.privateKey, "base64"), {
    ...noise,
    chungChi,
  });
  const edge = edgeInfo && Buffer.from(edgeInfo, "base64");
  const coEdge = edge?.length > 0 && edge.length <= 1024;
  const url = coEdge ? `${urlE2EE}?ED=${edge.toString("base64url")}` : urlE2EE;
  const ketNoi = taoSocket(url);
  const phien = taoPhienSocket(ketNoi, signal, handshakeTimeoutMs, () =>
    loiBatTay("Hết thời gian bắt tay Noise E2EE."),
  );
  const hangDoi = [];
  let transport;
  const boLocKhung = new Set();
  let doiFrame;
  let tongByte = 0;
  let byteGoi;
  const doByte = (size) => {
    byteGoi = Math.max(byteGoi, size);
  };
  let loiDong;
  function loiBatTay(thongBao, closeCode) {
    const loi = new Error(thongBao);
    loi.closeCode = closeCode;
    if (batTay?.ik) loi.retryXX = true;
    ketThuc(loi);
  }

  function ketThuc(loi, code = 4000) {
    if (loiDong) return;
    loiDong = loi;
    phien.dung(loi);
    doiFrame?.reject(loi);
    doiFrame = undefined;
    batTay = transport = undefined;
    boLocKhung.clear();
    hangDoi.length = 0;
    tongByte = 0;
    phien.close(code);
  }

  const docKhung = taoDocKhung((frame) => {
    if (loiDong) return;
    if (!transport) {
      const { finish, encrypt, decrypt, chungChi, thuLai } = batTay.hoanTat(frame);
      if (thuLai) {
        batTay = thuLai;
        phien.gui(taoKhung(thuLai.hello));
        phien.giaHan();
        return;
      }
      batTay = undefined;
      transport = { encrypt, decrypt, chungChi };
      if (finish) phien.gui(taoKhung(finish));
      phien.sanSang();
      return;
    }
    const bytes = transport.decrypt(frame);
    byteGoi = bytes.length;
    const goi = docFrame ? docFrame(bytes, gioiHanByte, doByte) : bytes;
    for (const xuLy of boLocKhung) {
      if (xuLy(goi)) return;
    }
    if (doiFrame) {
      doiFrame.resolve(goi);
      doiFrame = undefined;
      return;
    }
    if (hangDoi.length >= gioiHanKhung || tongByte + byteGoi > gioiHanByte) {
      throw new Error("Vượt giới hạn frame chờ xử lý E2EE.");
    }
    hangDoi.push({ goi, byte: byteGoi });
    tongByte += byteGoi;
  });

  phien.nghe({
    mo() {
      const hello = taoKhung(batTay.hello, PROLOGUE);
      phien.gui(coEdge ? Buffer.concat([taoKhung(edge, dauEdge), hello]) : hello);
    },
    doc: docKhung,
    loiSocket: () => loiBatTay("Lỗi WebSocket E2EE."),
    dong: (code) => loiBatTay(`WebSocket E2EE đã đóng (mã ${code}).`, code),
    huy: () => ketThuc(new Error("Đã dừng WebSocket E2EE.", { cause: signal.reason }), 1000),
    loiXuLy: ketThuc,
    loiByte: "Socket E2EE phải trả frame nhị phân.",
  });

  await phien.promise;
  return {
    chungChi: transport?.chungChi,
    signal: phien.signal,
    intercept(xuLy) {
      boLocKhung.add(xuLy);
      return () => boLocKhung.delete(xuLy);
    },
    send(bytes) {
      if (loiDong) throw loiDong;
      try {
        if (ketNoi.bufferedAmount > gioiHanByte) {
          throw new Error("Vượt giới hạn frame chờ gửi E2EE.");
        }
        phien.gui(taoKhung(transport.encrypt(bytes)));
      } catch (loi) {
        ketThuc(loi);
        throw loi;
      }
    },
    async receive() {
      if (loiDong) throw loiDong;
      if (hangDoi.length) {
        const { goi, byte } = hangDoi.shift();
        tongByte -= byte;
        return goi;
      }
      if (doiFrame) throw new Error("Transport E2EE đã có tác vụ chờ nhận frame.");
      doiFrame = Promise.withResolvers();
      return doiFrame.promise;
    },
    close(loi) {
      ketThuc(loi ?? new Error("Đã đóng transport E2EE."), loi ? 4001 : 1000);
    },
  };
}

module.exports = { moTransportE2EE };
