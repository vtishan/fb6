const { byteMediaToiDa, gioiHanTai } = require("./decrypt");
const { taoTuyenMedia } = require("../routing/media-connection");
const { taiFile } = require("./fetch-file");
const { taiChung } = require("../../../models/job/read");

const luotTaiToiDa = 2;
const luotChoToiDa = 32;
const byteTaiToiDa = 2 * (byteMediaToiDa + 26);

function taoTaiMedia(transport, gui, fetch = globalThis.fetch) {
  const layTuyenMedia = taoTuyenMedia(transport, gui);
  const hangDoi = new Set();
  const dangTai = new Set();
  let byteCho = 0;
  transport.signal.addEventListener(
    "abort",
    () => {
      for (const viec of hangDoi) viec.huyCho();
    },
    { once: true },
  );

  function chayHangDoi() {
    while (!transport.signal.aborted && dangTai.size < luotTaiToiDa && hangDoi.size) {
      const viec = hangDoi.values().next().value;
      hangDoi.delete(viec);
      const { batDau, signal, huyCho, resolve, reject } = viec;
      signal.removeEventListener("abort", huyCho);
      const tacVu = batDau()
        .then(resolve, reject)
        .finally(() => {
          dangTai.delete(tacVu);
          chayHangDoi();
        });
      dangTai.add(tacVu);
    }
  }

  async function xepHangTai(file, limit, signalNgoai, tepLuu) {
    const signal = signalNgoai
      ? AbortSignal.any([signalNgoai, transport.signal])
      : transport.signal;
    signal.throwIfAborted();
    if (hangDoi.size >= luotChoToiDa) {
      throw new Error("Hàng đợi tải media E2EE đã đầy.");
    }
    const doiTai = Promise.withResolvers();
    const viec = {
      ...doiTai,
      signal,
      batDau: () =>
        taiFile(
          file,
          limit,
          AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
          tepLuu,
          fetch,
          layTuyenMedia,
        ),
      huyCho() {
        if (!hangDoi.delete(viec)) return;
        signal.removeEventListener("abort", viec.huyCho);
        doiTai.reject(signal.reason ?? transport.signal.reason);
      },
    };
    hangDoi.add(viec);
    signal.addEventListener("abort", viec.huyCho, { once: true });
    chayHangDoi();
    return doiTai.promise;
  }

  async function taiTep(file, { signal, maxBytes } = {}, tepLuu) {
    const limit = gioiHanTai(maxBytes);
    if (tepLuu) return xepHangTai(file, limit, signal, tepLuu);
    signal?.throwIfAborted();
    transport.signal.throwIfAborted();
    // Mỗi người gọi nhận một Buffer có thể sửa riêng.
    const byte = limit + 26;
    if (byteCho + byte > byteTaiToiDa) throw new Error("Hàng đợi tải media E2EE đã đầy.");
    byteCho += byte;
    try {
      const [tep] = await taiChung(transport, file, [limit], async ([limit], signalTai) => {
        const bytes = await xepHangTai(file, limit, signalTai);
        return new Map([[limit, { bytes, daGiao: false }]]);
      }, signal, { timeoutMs: null }); // Thời hạn tải bắt đầu khi tác vụ ra khỏi hàng đợi.
      if (tep.daGiao) return Buffer.from(tep.bytes);
      tep.daGiao = true;
      return tep.bytes;
    } finally {
      byteCho -= byte;
    }
  }
  taiTep.choXong = () => Promise.all(dangTai);
  return taiTep;
}

module.exports = { taoTaiMedia };
