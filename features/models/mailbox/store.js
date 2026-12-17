const { DatabaseSync } = require("node:sqlite");
const { mkdirSync } = require("node:fs");
const { dirname, join } = require("node:path");
const { taoBang, nangCap } = require("./schema");
const { taoDocBanGhi } = require("./records");
const { taoTrangHopThu } = require("./pages");
const { taoGiaoDich } = require("./transaction");

const thuMucMacDinh = join(__dirname, "..", "..", "..", "data", "mailbox.sqlite");

function moKhoHopThu(taiKhoan, file = thuMucMacDinh, profileTTL = 86_400_000) {
  if (!Number.isSafeInteger(profileTTL) || profileTTL < 0) throw new TypeError("userInfoTtlMs phải là số nguyên không âm.");
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  taoBang(db);
  try {
    nangCap(db);
  } catch (error) {
    db.close();
    throw error;
  }
  const sql = (query) => db.prepare(query);
  sql("INSERT OR IGNORE INTO mailbox_account(account) VALUES (?)").run(taiKhoan);
  const account = sql("SELECT revision, epoch FROM mailbox_account WHERE account = ?");
  const trangThai = () => account.get(taiKhoan);
  const cursor = sql("SELECT cursor FROM mailbox_cursors WHERE account=? AND sync_group=?");
  const docCursor = (group) => cursor.get(taiKhoan, group)?.cursor;
  const { doc, docNhieu, thanhVien, coAdminChuaBiet, docThanhVienTrang, demThanhVien } = taoDocBanGhi(db, taiKhoan);
  const { ghiTrang, docPhamVi, docTrang } = taoTrangHopThu(db, taiKhoan, trangThai);
  const ghiGiaoDich = taoGiaoDich(db, taiKhoan, { thanhVien, demThanhVien, docCursor, ghiTrang });

  return {
    profileTTL, doc, docNhieu, thanhVien, ghiGiaoDich, coAdminChuaBiet, docThanhVienTrang,
    trangThai, cursor: docCursor, close: () => db.close(), docPhamVi, docTrang,
  };
}

module.exports = { moKhoHopThu, thuMucMacDinh };
