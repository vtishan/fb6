const { docJson } = require("../../../../shared/data");
const { docGoi, coLoi } = require("./packets");
const { docThuTuc, docMa, thamSo, lenhTin, laThanhVienHienTai } = require("./procedures");

const dauGiaoDich = new Set([
  "executeFirstBlockForSyncTransaction",
  "executeFirstBlockForSyncTransactionV4",
]);
const cuoiGiaoDich = "executeFinallyBlockForSyncTransaction";
const goiDangDoc = new WeakMap();

function* docCacGiaoDich(buoc) {
  let lenh = [];
  let dau;
  for (const item of docThuTuc(buoc)) {
    const ten = item[1];
    if (dauGiaoDich.has(ten)) {
      if (lenh.length || dau) yield { lenh, dau };
      const laV4 = ten === "executeFirstBlockForSyncTransactionV4";
      dau = {
        item,
        group: docMa(item, 0),
        previous: thamSo(item, 2) ?? null,
        cursor: thamSo(item, 3),
        resnapshot: laV4 && (thamSo(item, 6) === true || String(thamSo(item, 5)) === "3"),
      };
      lenh = [];
    } else if (ten === cuoiGiaoDich) {
      // LSExecuteFinallyBlockForSyncTransaction dùng false để giữ epoch của subscription.
      yield { lenh, dau, cuoi: item, complete: typeof thamSo(item, 0) === "boolean" };
      lenh = [];
      dau = undefined;
    } else {
      lenh.push(item);
    }
  }
  if (lenh.length || dau) yield { lenh, dau };
}

function docGiaoDich(duLieu) {
  const cached = goiDangDoc.get(duLieu);
  if (cached) return cached;
  const batches = [];
  let coBuoc = false;
  let payload;
  for (const packet of docGoi(duLieu)) {
    const data = docJson(packet?.payload ?? packet);
    if (packet === duLieu) payload = data;
    if (!Array.isArray(data?.step)) continue;
    coBuoc = true;
    for (const batch of docCacGiaoDich(data.step)) batches.push(batch);
  }
  return { batches, coBuoc, payload };
}

function voiGoiDaDoc(goi, decoded, chay) {
  goiDangDoc.set(goi, decoded);
  try {
    return chay();
  } finally {
    goiDangDoc.delete(goi);
  }
}

module.exports = {
  docGoi, docThuTuc, thamSo, docMa, docGiaoDich, voiGoiDaDoc,
  coLoi, lenhTin, laThanhVienHienTai,
};
