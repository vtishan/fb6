const { soDuong } = require("../../../../shared/data");
const { docMa, thamSo } = require("../../protocol/payload");
const { folderTheoParent } = require("./fields");

function ghiPhamVi(tx, lenh) {
  const scope = docMa(lenh, 0);
  if (lenh[1] === "truncateThreadRangeTablesForSyncGroup") {
    if (scope) tx.boPhamViLS(scope);
    return;
  }

  const isInbox = lenh[1] === "upsertInboxThreadsRange";
  const offset = isInbox ? 0 : 1;
  const folder = isInbox ? "INBOX" : folderTheoParent.get(String(thamSo(lenh, 1)));
  const more = thamSo(lenh, 2 + offset);
  const floor = more === false ? 0 : soDuong(thamSo(lenh, 1 + offset));
  if (
    folder &&
    (scope === "1" || scope === "95") &&
    thamSo(lenh, 3 + offset) === false &&
    typeof more === "boolean" &&
    floor != null
  ) {
    tx.ghiPhamViLS(folder, scope, floor === 0 ? 0 : floor + 1);
  }
}

module.exports = { ghiPhamVi };
