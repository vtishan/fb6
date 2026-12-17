const { open } = require("node:fs/promises");
const { DatabaseSync } = require("node:sqlite");

async function khoaTep(tep) {
  // SQLite dùng khóa của hệ điều hành và tự nhả khóa khi tiến trình chết.
  const tepKhoa = `${tep}.guard.sqlite`;
  const khoa = await moSqlite(tepKhoa);
  try {
    khoa.exec("BEGIN IMMEDIATE");
  } catch (loi) {
    khoa.close();
    if (loi.errcode === 5) {
      throw Object.assign(
        new Error("Kho E2EE đang được listener hoặc tiến trình khác sử dụng.", { cause: loi }),
        { code: "E2EE_STORE_LOCKED" },
      );
    }
    throw loi;
  }
  return () => khoa.close();
}

async function moSqlite(tep) {
  const tepMoi = await open(tep, "a", 0o600);
  await tepMoi.close();
  return new DatabaseSync(tep);
}

function giaoDich(db, ghi) {
  db.exec("BEGIN IMMEDIATE");
  try {
    ghi();
    db.exec("COMMIT");
  } catch (loi) {
    db.exec("ROLLBACK");
    throw loi;
  }
}

module.exports = { khoaTep, moSqlite, giaoDich };
