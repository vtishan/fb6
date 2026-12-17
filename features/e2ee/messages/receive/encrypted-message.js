const { taoThongTin } = require("../../../../shared/delta");
const { giaiMaTin } = require("../../signal/messages/decrypt");
const { phanHoiTin, khoaStanzaTin } = require("../../signal/messages/stanza");
const { taoRetry } = require("../../signal/prekey/retry");
const { docSuKienE2EE } = require("../events/format");

function taoSuKienNhan(context, kind, options) {
  const { threadId, isGroup, sender, id, timestamp, from, participant } = context;
  const thongTin = taoThongTin(threadId, isGroup, sender.userId, id, timestamp);
  return {
    idTin: JSON.stringify([kind, from, participant, id]),
    suKien: docSuKienE2EE(thongTin, options),
  };
}

function taoXuLyTinMaHoa({ transport, gui, thietBi, kho, onError, duaTin, duaSuKien }) {
  const daRetry = new Set();
  return async function xuLyTinMaHoa(stanza) {
    let ketQua;
    try {
      ketQua = await giaiMaTin(stanza, thietBi, kho);
    } catch (loi) {
      onError(loi);
      const retry = loi.retryTin;
      if (retry) {
        const khoa = khoaStanzaTin(retry.context, retry.count);
        if (!daRetry.has(khoa)) {
          const receipt = await taoRetry(stanza, retry, thietBi, kho);
          if (receipt) {
            gui(receipt);
            daRetry.add(khoa);
            if (daRetry.size > 2048) daRetry.delete(daRetry.keys().next().value);
          }
        }
      }
      const context = loi.contextTin;
      if (context) {
        await duaSuKien([
          taoSuKienNhan(context, "decrypt_failed", {
            rawType: "decryption_failed",
            data: { code: loi.code ?? "E2EE_DECRYPT_FAILED" },
          }),
        ]);
      }
      return true;
    }
    if (transport.signal.aborted) return false;
    if (ketQua.unavailable) {
      const suKien = taoSuKienNhan(ketQua.context, "unavailable", {
        transport: { placeholder: { type: "UNAVAILABLE_MESSAGE" } },
      });
      await duaSuKien([suKien], () => gui(phanHoiTin(stanza, ketQua)));
    } else {
      gui(phanHoiTin(stanza, ketQua));
      await duaTin(ketQua);
      for (const tin of ketQua.tinKhac ?? []) await duaTin(tin);
    }
    return true;
  };
}

module.exports = { taoXuLyTinMaHoa };
