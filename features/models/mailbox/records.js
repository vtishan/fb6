const { adminChuaBiet } = require("./schema");

function taoDocBanGhi(db, taiKhoan) {
  const sql = (query) => db.prepare(query);
  const members = sql("SELECT member, fields FROM mailbox_records WHERE account=? AND kind='member' AND id=?");
  const many = sql(`SELECT r.id, r.fields FROM json_each(?) AS wanted
    CROSS JOIN mailbox_records AS r ON r.account=? AND r.kind=? AND r.id=wanted.value AND r.member=''`);
  many.setReturnArrays(true);
  const details = sql(`SELECT m.id, m.member, m.fields
    FROM json_each(?) AS wanted
    CROSS JOIN mailbox_records AS m INDEXED BY mailbox_present_members
    ON m.account=? AND m.kind='member' AND m.id=wanted.value AND m.member_present=1`);
  details.setReturnArrays(true);
  const hasUnknownAdmin = sql(`SELECT 1 FROM mailbox_records INDEXED BY mailbox_unknown_admin WHERE account=? AND kind='member' AND id=?
    AND member_present=1 AND ${adminChuaBiet} LIMIT 1`);
  const memberCount = sql(`SELECT count(*) AS count FROM mailbox_records INDEXED BY mailbox_present_members WHERE account=? AND kind='member' AND id=?
    AND member_present=1`);

  const fieldsOne = sql("SELECT fields FROM mailbox_records WHERE account=? AND kind=? AND id=? AND member=?");
  const doc = (kind, id, member = "") => JSON.parse(fieldsOne.get(taiKhoan, kind, id, member)?.fields ?? "{}");

  function thanhVien(id) {
    return members.all(taiKhoan, id).map(({ member, fields }) => [member, JSON.parse(fields)]);
  }

  function docNhieu(kind, ids) {
    const result = new Map();
    if (ids.length) for (const [id, fields] of many.iterate(JSON.stringify(ids), taiKhoan, kind)) {
      result.set(id, JSON.parse(fields));
    }
    return result;
  }

  return {
    doc, docNhieu, thanhVien,
    coAdminChuaBiet: (id) => hasUnknownAdmin.get(taiKhoan, id) !== undefined,
    docThanhVienTrang(ids) {
      return ids.length ? details.iterate(JSON.stringify(ids), taiKhoan) : [];
    },
    demThanhVien: (id) => memberCount.get(taiKhoan, id).count,
  };
}

module.exports = { taoDocBanGhi };
