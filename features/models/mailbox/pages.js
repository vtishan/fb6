const dauHopThu = Number.MAX_SAFE_INTEGER + 1;

function taoTrangHopThu(db, taiKhoan, trangThai) {
  const sql = (query) => db.prepare(query);
  const putRange = sql("INSERT INTO mailbox_pages VALUES (?,?,?,?)");
  const nextRange = sql(`SELECT cast(upper AS REAL) AS upper, cast(floor AS REAL) AS floor FROM mailbox_pages
    WHERE account=? AND folder=? AND upper>=? ORDER BY mailbox_pages.upper LIMIT 1`);
  const firstOverlap = sql(`SELECT cast(floor AS REAL) AS floor FROM mailbox_pages
    WHERE account=? AND folder=? AND upper>=? AND upper<=? ORDER BY upper LIMIT 1`);
  const deleteRanges = sql("DELETE FROM mailbox_pages WHERE account=? AND folder=? AND upper>=? AND upper<=?");
  const lsRanges = sql("SELECT cast(floor AS REAL) AS floor FROM mailbox_ls_ranges WHERE account=? AND folder=? AND sync_group IN ('1','95')");
  const list = (group) => sql(`SELECT id, activity FROM mailbox_records
    WHERE account=? AND kind='thread' AND folder=? AND listed_epoch=? ${group ? "AND group_chat=?" : ""}
    AND activity >= ? AND (activity,id) < (?,?) ORDER BY activity DESC,id DESC LIMIT ?`);
  const listAll = list(false), listGroup = list(true);
  const unknownGroup = sql(`SELECT 1 FROM mailbox_records WHERE account=? AND kind='thread' AND folder=? AND listed_epoch=?
    AND activity >= ? AND activity < ? AND group_chat IS NULL LIMIT 1`);

  function ghiTrang(folder, upper, floor) {
    if (floor >= upper) return;
    const right = nextRange.get(taiKhoan, folder, upper);
    if (right?.floor <= floor) return;
    if (right?.floor <= upper) upper = right.upper;
    const left = firstOverlap.get(taiKhoan, folder, floor, upper);
    if (left) {
      deleteRanges.run(taiKhoan, folder, floor, upper);
      floor = Math.min(floor, left.floor);
    }
    putRange.run(taiKhoan, folder, upper, floor);
  }

  // Chỉ nối các khoảng liên tục với mốc bắt đầu của trang.
  function docPhamVi(folder, upper, locNhom) {
    const groups = lsRanges.all(taiKhoan, folder);
    let floor = groups.length === 2 ? Math.min(upper, Math.max(...groups.map((row) => row.floor))) : upper;
    if (locNhom && floor < upper && unknownGroup.get(taiKhoan, folder, trangThai().epoch, floor, upper)) floor = upper;
    if (!floor) return 0;
    const row = nextRange.get(taiKhoan, folder, floor);
    return row ? Math.min(floor, row.floor) : floor;
  }

  function docTrang(folder, floor, timestamp, beforeID, isGroup, limit) {
    const before = timestamp ?? dauHopThu;
    const args = [taiKhoan, folder, trangThai().epoch];
    const key = [floor, before, beforeID ?? "", limit];
    return isGroup == null ? listAll.all(...args, ...key) : listGroup.all(...args, Number(isGroup), ...key);
  }

  return { ghiTrang, docPhamVi, docTrang };
}

module.exports = { dauHopThu, taoTrangHopThu };
