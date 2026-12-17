const { taoTaiMedia } = require("../../media/download/queue");
const { kiemTraDangNhap } = require("./login-status");
const { docStanza } = require("../../protocol/wap/decode-stanza");
const { maHoaStanza } = require("../../protocol/wap/encode-stanza");
const { boTaoPrekey } = require("../../signal/prekey/upload");
const { moTransportE2EE } = require("../transport/socket");

async function moPhien(cauHinh, thietBi, kho, taoSocket, options) {
  const { loginTimeoutMs = 15_000 } = options;
  const edgeInfo = kho.doc("meta", "edge");
  const moTransport = (chungChi) =>
    moTransportE2EE(cauHinh, thietBi, taoSocket, {
      ...options,
      edgeInfo,
      docFrame: docStanza,
      chungChi,
    });
  const chungChi = kho.doc("meta", "certificate");
  let transport;
  try {
    transport = await moTransport(chungChi);
  } catch (loi) {
    if (!loi.retryXX || options.signal.aborted) throw loi;
    transport = await moTransport();
  }
  const henGio = setTimeout(
    () => transport.close(new Error("Hết thời gian đăng nhập E2EE.")),
    loginTimeoutMs,
  );
  let prekeys;
  try {
    for (;;) {
      const stanza = await transport.receive();
      if (stanza.tag === "success") break;
      kiemTraDangNhap(stanza);
    }
    if (transport.chungChi) {
      await kho.capNhat(({ ghi }) => ghi("meta", "certificate", transport.chungChi));
    }
    const gui = (nut) => transport.send(maHoaStanza(nut));
    const taiMedia = taoTaiMedia(transport, gui, options.fetch);
    prekeys = boTaoPrekey(thietBi, kho, gui, { ...options, onUploadTimeout: transport.close });
    await prekeys.taiLen();
    return { transport, gui, prekeys, taiMedia };
  } catch (loi) {
    prekeys?.close();
    transport.close();
    throw loi;
  } finally {
    clearTimeout(henGio);
  }
}

module.exports = { moPhien };
