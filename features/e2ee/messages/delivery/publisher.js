const { doiHoacHuy } = require("../../../../shared/data");
const { ganLinkMedia } = require("../../media/attachments/download-source");
const { danhDauNhieuTin } = require("../../signal/messages/outbox");
const { docChuyenMetadata } = require("../events/metadata");
const { docTinE2EE } = require("../format/message");
const { taoKhoAlbum } = require("./album");

const daHuy = Symbol("đã hủy callback");

function taoPhatTin(transport, kho, khoLink, khiCoTin, options) {
  const { onError, albumTimeoutMs = 5_000 } = options;
  const dangPhat = new Map();
  const canTai = (tep) => tep.encrypted && !tep.url && tep.download;
  const signal = transport.signal;
  async function phatTin(cacId, suKien, khoaAlbum) {
    try {
      for (const tep of suKien?.attachments ?? []) {
        if (!canTai(tep)) continue;
        try {
          await ganLinkMedia(tep, khoLink, signal);
        } catch (loi) {
          tep.mediaError = loi.message;
          if (!signal.aborted) onError(loi);
        }
      }
      if (suKien && !Object.hasOwn(suKien, "isE2EE")) {
        Object.defineProperty(suKien, "isE2EE", { value: true });
      }
      const chuyenTrangThai = suKien?.kind === "metadata_sync" ? docChuyenMetadata(suKien) : [];
      if (
        signal.aborted ||
        (suKien && (await doiHoacHuy(khiCoTin(suKien), signal, daHuy)) === daHuy)
      )
        return false;
      for (const tin of chuyenTrangThai) {
        if (signal.aborted || (await doiHoacHuy(khiCoTin(tin), signal, daHuy)) === daHuy)
          return false;
      }
    } catch (loi) {
      onError(loi);
      return false;
    }
    return danhDauNhieuTin(kho, cacId, khoaAlbum).then(
      () => true,
      (loi) => {
        if (!signal.aborted) onError(loi);
        return false;
      },
    );
  }

  const album = taoKhoAlbum(kho, phatTin, transport.close, albumTimeoutMs);

  async function duaTin(ketQua) {
    const { idTin } = ketQua;
    if (!idTin || dangPhat.has(idTin) || signal.aborted) return;
    let tin;
    try {
      tin = ketQua.suKien ?? docTinE2EE(ketQua, options.taiTep);
    } catch (loi) {
      onError(loi);
      return;
    }
    const thuocAlbum = album.them(idTin, tin);
    if (thuocAlbum) return thuocAlbum === true ? undefined : thuocAlbum;
    if (tin?.attachments?.some(canTai)) {
      const tacVu = phatTin([idTin], tin)
        .catch(transport.close)
        .finally(() => dangPhat.delete(idTin));
      dangPhat.set(idTin, tacVu);
    } else {
      await phatTin([idTin], tin);
    }
  }

  async function duaSuKien(cacTin, phanHoi) {
    const canLuu = cacTin.some(({ idTin }) => idTin);
    const chuaPhat = canLuu
      ? await kho.capNhat(({ doc, ghi, daNhan }) =>
          cacTin.flatMap((tin) => {
            const { idTin, suKien } = tin;
            if (daNhan(idTin)) return [];
            const daLuu = doc("outbox", idTin);
            if (!daLuu) ghi("outbox", idTin, { suKien });
            return [{ idTin, suKien: daLuu?.suKien ?? suKien }];
          }),
        )
      : cacTin;
    if (signal.aborted) return;
    phanHoi?.();
    for (const tin of chuaPhat) {
      if (signal.aborted) break;
      if (tin.idTin) await duaTin(tin);
      else await phatTin([], tin.suKien);
    }
  }

  return { duaTin, duaSuKien, close: () => Promise.all([album.close(), ...dangPhat.values()]) };
}

module.exports = { taoPhatTin };
