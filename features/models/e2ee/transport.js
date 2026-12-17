const { loaiPhanHoiIq, taoIq, timNut } = require("../../e2ee/protocol/wap/stanza");

async function doiPhanHoi(transport, gui, stanza, docKetQua, signal) {
  signal.throwIfAborted();
  const { promise, resolve, reject } = Promise.withResolvers();
  const donLoc = transport.intercept((phanHoi) => {
    try {
      if (!docKetQua(phanHoi)) return false;
      resolve(phanHoi);
    } catch (loi) {
      reject(loi);
    }
    return true;
  });
  const khiHuy = () => reject(signal.reason);
  const henGio = setTimeout(() => reject(new Error("Hết thời gian chờ Messenger trả lời tác vụ E2EE.")), 15_000);
  henGio.unref();
  signal.addEventListener("abort", khiHuy, { once: true });
  try {
    try {
      gui(stanza);
    } catch (loi) {
      reject(loi);
    }
    return await promise;
  } finally {
    donLoc();
    clearTimeout(henGio);
    signal.removeEventListener("abort", khiHuy);
  }
}

function goiIq({ transport, gui, taoMa }, xmlns, content, signal, { type = "get", to } = {}) {
  const id = taoMa();
  signal = signal ? AbortSignal.any([signal, transport.signal]) : transport.signal;
  return doiPhanHoi(transport, gui, taoIq(type, id, xmlns, content, to), (phanHoi) => {
    const ketQua = loaiPhanHoiIq(phanHoi, id, to);
    if (ketQua === "error") {
      const code = timNut(phanHoi, "error")?.attrs.code;
      throw new Error(`Messenger từ chối IQ E2EE (${xmlns}${code ? `, mã ${code}` : ""}).`);
    }
    return ketQua === "result";
  }, signal);
}

module.exports = { doiPhanHoi, goiIq };
