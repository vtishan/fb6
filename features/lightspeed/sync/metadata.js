const { docJson } = require("../../../shared/data");
const { taoKhungGui, taoKhungDongLuong } = require("../../../shared/dgw/frames");
const { taoDotSync } = require("../protocol/ids");
const { coLoi, docGiaoDich } = require("../protocol/payload");
const { luuGiaoDich } = require("../mailbox/transactions");
const { luongCapNhat, luongMetadataE2EE, luongCapNhatMetadataE2EE } = require("./streams");

const phienBan = JSON.rawJSON("28994265780212164");
const maCapNhat = 0x7fffffff;
const luongDatTruoc = [luongMetadataE2EE, luongCapNhatMetadataE2EE];

function taoDongBoMetadata({ guiKhung, phat, kho, metadata }) {
  let daTaiSnapshot = false;

  function gui(cursor) {
    const banDau = cursor == null;
    if (banDau) daTaiSnapshot = true;
    const luong = banDau ? luongMetadataE2EE : luongCapNhatMetadataE2EE;
    const noiDung = {
      database: 95,
      epoch_id: taoDotSync(),
      last_applied_cursor: cursor,
      sync_params: banDau ? metadata.syncParams : undefined,
      version: phienBan,
    };
    guiKhung(taoKhungGui(metadata.appID, luong, banDau ? 1 : 2, noiDung, banDau ? 0 : maCapNhat));
  }

  function nhan(luong, json) {
    const banDau = luong === luongMetadataE2EE;
    try {
      const goi = docJson(json);
      if (!goi || coLoi(goi)) throw new Error("Messenger từ chối cập nhật metadata E2EE.");
      const { batches } = docGiaoDich(goi);
      const applied = kho
        ? luuGiaoDich(kho, batches, "e2ee-metadata", { realtime: !banDau }).applied
        : batches;
      if (banDau) {
        const cursor = kho?.cursor("95") ?? applied.findLast(({ dau }) => dau?.group === "95")?.dau.cursor;
        if (!cursor) throw new Error("Messenger không trả cursor metadata E2EE.");
        return () => gui(cursor);
      }
      if (applied.length) {
        daTaiSnapshot = false;
        phat(luongCapNhat, goi, "realtime", applied);
      }
    } catch (loi) {
      if (!banDau && !daTaiSnapshot) {
        return () => {
          guiKhung(taoKhungDongLuong(luongCapNhatMetadataE2EE));
          gui();
        };
      }
      metadata.onError(loi);
    }
  }

  return {
    luongDatTruoc,
    coLuong: (luong) => luongDatTruoc.includes(luong),
    mo: () => gui(kho?.cursor("95")),
    nhan,
  };
}

module.exports = { taoDongBoMetadata };
