const adminChuaBiet = "coalesce(json_type(fields, '$.admin') IN ('true','false'), 0)=0";

function taoBang(db) {
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS mailbox_account (
      account TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 0, epoch INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS mailbox_records (
      account TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, member TEXT NOT NULL,
      fields TEXT NOT NULL, versions TEXT NOT NULL,
      folder TEXT, activity INTEGER, listed_epoch INTEGER, group_chat INTEGER,
      PRIMARY KEY(account, kind, id, member)
    );
    CREATE INDEX IF NOT EXISTS mailbox_thread_list ON mailbox_records
      (account, kind, folder, listed_epoch, activity DESC, id DESC);
    CREATE INDEX IF NOT EXISTS mailbox_unknown_group ON mailbox_records
      (account, folder, listed_epoch, activity) WHERE kind='thread' AND group_chat IS NULL;
    CREATE TABLE IF NOT EXISTS mailbox_cursors (
      account TEXT NOT NULL, sync_group TEXT NOT NULL, cursor TEXT NOT NULL,
      PRIMARY KEY(account, sync_group)
    );
    CREATE TABLE IF NOT EXISTS mailbox_cursor_history (
      account TEXT NOT NULL, sync_group TEXT NOT NULL, cursor TEXT NOT NULL, revision INTEGER NOT NULL,
      PRIMARY KEY(account, sync_group, cursor)
    );
    CREATE TABLE IF NOT EXISTS mailbox_pages (
      account TEXT NOT NULL, folder TEXT NOT NULL, upper INTEGER NOT NULL, floor INTEGER NOT NULL,
      PRIMARY KEY(account, folder, upper)
    );
    CREATE TABLE IF NOT EXISTS mailbox_ls_ranges (
      account TEXT NOT NULL, folder TEXT NOT NULL, sync_group TEXT NOT NULL, floor INTEGER NOT NULL,
      PRIMARY KEY(account, folder, sync_group)
    );
    CREATE TABLE IF NOT EXISTS mailbox_scope_revision (
      account TEXT NOT NULL, sync_group TEXT NOT NULL, revision INTEGER NOT NULL,
      PRIMARY KEY(account,sync_group)
    );
  `);
}

function nangCap(db) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const columns = db.prepare("PRAGMA table_xinfo(mailbox_records)").all();
    if (!columns.some(({ name }) => name === "member_present")) {
      db.exec(`ALTER TABLE mailbox_records ADD COLUMN member_present INTEGER
        GENERATED ALWAYS AS (json_type(fields, '$.present') IS 'true') VIRTUAL;
        ALTER TABLE mailbox_ls_ranges ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        CREATE INDEX mailbox_thread_group_list ON mailbox_records
          (account, folder, listed_epoch, group_chat, activity DESC, id DESC) WHERE kind='thread';
        CREATE INDEX mailbox_present_members ON mailbox_records
          (account, id, member) WHERE kind='member' AND member_present=1;
        CREATE INDEX mailbox_unknown_admin ON mailbox_records
          (account, id) WHERE kind='member' AND member_present=1 AND ${adminChuaBiet};
        CREATE INDEX mailbox_cursor_revision ON mailbox_cursor_history (account,sync_group,revision);
        CREATE INDEX mailbox_ls_group ON mailbox_ls_ranges (account,sync_group);
        DELETE FROM mailbox_cursor_history WHERE rowid IN (
          SELECT rowid FROM (
            SELECT rowid,row_number() OVER (PARTITION BY account,sync_group ORDER BY revision DESC,rowid DESC) AS age
            FROM mailbox_cursor_history
          ) WHERE age > 1024
        );`);
      // Rebuild the union of legacy HTTP intervals, including the inbox-head sentinel.
      const old = db.prepare(`SELECT account,folder,cast(upper AS REAL) AS upper,cast(floor AS REAL) AS floor
        FROM mailbox_pages ORDER BY account DESC,folder DESC,mailbox_pages.upper DESC`).all();
      db.exec("DELETE FROM mailbox_pages");
      const insert = db.prepare("INSERT INTO mailbox_pages VALUES (?,?,?,?)");
      let pending;
      for (const row of old) {
        if (pending?.account === row.account && pending.folder === row.folder && row.upper >= pending.floor) {
          pending.floor = Math.min(pending.floor, row.floor);
        } else {
          if (pending) insert.run(pending.account, pending.folder, pending.upper, pending.floor);
          pending = row;
        }
      }
      if (pending) insert.run(pending.account, pending.folder, pending.upper, pending.floor);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

module.exports = { taoBang, nangCap, adminChuaBiet };
