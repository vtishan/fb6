const soDongGiaoDich = 256;

function taoGiaoDich(db, taiKhoan, { thanhVien, demThanhVien, docCursor, ghiTrang }) {
  const sql = (query) => db.prepare(query);
  const bump = sql("UPDATE mailbox_account SET revision = revision + 1, epoch = epoch + ? WHERE account = ? RETURNING revision, epoch");
  const one = sql("SELECT fields, versions FROM mailbox_records WHERE account=? AND kind=? AND id=? AND member=?");
  const upsert = sql(`INSERT INTO mailbox_records(account,kind,id,member,fields,versions,folder,activity,listed_epoch,group_chat)
    VALUES (?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(account,kind,id,member) DO UPDATE SET fields=excluded.fields, versions=excluded.versions,
    folder=excluded.folder, activity=excluded.activity, listed_epoch=excluded.listed_epoch, group_chat=excluded.group_chat`);
  const putCursor = sql("INSERT OR REPLACE INTO mailbox_cursors VALUES (?,?,?)");
  const pastCursor = sql("SELECT 1 FROM mailbox_cursor_history WHERE account=? AND sync_group=? AND cursor=?");
  const rememberCursor = sql(`INSERT OR REPLACE INTO mailbox_cursor_history
    SELECT ?,?,?,coalesce(max(revision),0)+1 FROM mailbox_cursor_history WHERE account=? AND sync_group=?
    RETURNING revision`);
  const trimCursors = sql("DELETE FROM mailbox_cursor_history WHERE account=? AND sync_group=? AND revision < ?");
  const clearPages = sql("DELETE FROM mailbox_pages WHERE account=?");
  const putLSRange = sql(`INSERT INTO mailbox_ls_ranges(account,folder,sync_group,floor,revision) VALUES (?,?,?,?,?)
    ON CONFLICT(account,folder,sync_group) DO UPDATE SET floor=excluded.floor,revision=excluded.revision
    WHERE mailbox_ls_ranges.revision<=? OR mailbox_ls_ranges.revision=excluded.revision`);
  const clearLSRanges = sql("DELETE FROM mailbox_ls_ranges WHERE account=? AND sync_group=? AND (revision<=? OR revision=?)");
  const scopeRevision = sql("SELECT revision FROM mailbox_scope_revision WHERE account=? AND sync_group=?");
  const putScopeRevision = sql("INSERT OR REPLACE INTO mailbox_scope_revision VALUES (?,?,?)");
  const resetTables = [
    ...["mailbox_pages", "mailbox_ls_ranges", "mailbox_scope_revision"].map((table) => sql(`DELETE FROM ${table} WHERE account=?`)),
    sql("DELETE FROM mailbox_cursors WHERE account=? AND sync_group<>'95'"),
    sql("DELETE FROM mailbox_cursor_history WHERE account=? AND sync_group<>'95'"),
  ];
  const reconcile = sql(`UPDATE mailbox_records SET listed_epoch=NULL,
      fields=json_set(fields,'$.listedEpoch',NULL), versions=json_set(versions,'$.listedEpoch',?)
    WHERE account=? AND kind='thread' AND folder=? AND listed_epoch=? AND activity>=? AND activity<?
      AND id NOT IN (SELECT value FROM json_each(?))
      AND max(coalesce(json_extract(versions,'$.folder'),0),coalesce(json_extract(versions,'$.timestamp'),0),
        coalesce(json_extract(versions,'$.listedEpoch'),0))<=?`);

  return function ghiGiaoDich(chay, { before = Infinity, reset = false } = {}) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const { revision, epoch } = bump.get(Number(reset), taiKhoan);
      if (reset) for (const statement of resetTables) statement.run(taiKhoan);
      // Keep all coalesced writes within this SQLite transaction, even when the
      // working set is too large to keep in JS until COMMIT.
      const records = new Map(), dirty = new Set();
      const cursors = new Map(), changedCursors = new Map();
      let cached = 0;
      const moiHon = (version) => version > before && version !== revision;
      const scopeDaDoi = (group) => before !== Infinity && moiHon(scopeRevision.get(taiKhoan, group)?.revision);
      function flush() {
        for (const { kind, id, member, fields, versions } of dirty) {
          const thread = kind === "thread";
          const listedEpoch = thread && !fields.deleted && !fields.hidden ? fields.listedEpoch ?? null : null;
          upsert.run(taiKhoan, kind, id, member, JSON.stringify(fields), JSON.stringify(versions),
            thread ? fields.folder?.toUpperCase() ?? null : null,
            thread && fields.timestamp != null ? Number(fields.timestamp) : null, listedEpoch,
            thread && typeof fields.isGroup === "boolean" ? Number(fields.isGroup) : null);
        }
        dirty.clear();
      }
      function load(kind, id, member = "") {
        if (cached >= soDongGiaoDich) {
          flush();
          records.clear();
          cached = 0;
        }
        let byKey = records.get(kind);
        if (!byKey) records.set(kind, (byKey = new Map()));
        // The nested map keeps thread and participant IDs distinct even if either contains punctuation.
        if (kind === "member") {
          let byMember = byKey.get(id);
          if (!byMember) byKey.set(id, (byMember = new Map()));
          byKey = byMember;
        }
        const key = kind === "member" ? member : id;
        let entry = byKey.get(key);
        if (entry) return entry;
        const row = one.get(taiKhoan, kind, id, member);
        entry = { kind, id, member, fields: JSON.parse(row?.fields ?? "{}"), versions: JSON.parse(row?.versions ?? "{}") };
        byKey.set(key, entry);
        cached++;
        return entry;
      }
      function ghi(kind, id, patch, member = "") {
        const thread = kind === "member" ? load("thread", id) : null;
        const row = load(kind, id, member);
        const { fields, versions } = row;
        if (kind === "thread" && moiHon(versions.deleted) && fields.deleted) return;
        if (thread && (thread.fields.deleted ||
            (moiHon(versions.present) && (!fields.present || patch.present === false)) ||
            (moiHon(thread.versions.memberReset) && (!fields.present || patch.present === false)))) return;
        let changed = false;
        for (const [key, value] of Object.entries(patch)) {
          // HTTP và trang tải thêm chỉ ghi các trường chưa đổi từ lúc bắt đầu tải.
          if (value === undefined || moiHon(versions[key])) continue;
          fields[key] = value;
          versions[key] = revision;
          changed = true;
        }
        if (changed) dirty.add(row);
      }
      const tx = {
        epoch, ghi, moiHon,
        doc: (kind, id, member) => load(kind, id, member).fields,
        docPhienBan: (kind, id) => load(kind, id).versions,
        thanhVien(id) {
          flush();
          return thanhVien(id);
        },
        demThanhVien(id) {
          flush();
          return demThanhVien(id);
        },
        cursor(group) {
          if (!cursors.has(group)) cursors.set(group, docCursor(group));
          return cursors.get(group);
        },
        daApDungCursor: (group, value) => pastCursor.get(taiKhoan, group, value) !== undefined,
        ghiCursor(group, value) {
          cursors.set(group, value);
          changedCursors.set(group, rememberCursor.get(taiKhoan, group, value, taiKhoan, group).revision);
        },
        ghiTrang(folder, upper, floor) {
          if (!scopeDaDoi("")) ghiTrang(folder, upper, floor);
        },
        ghiPhamViLS(folder, group, floor) {
          if (!scopeDaDoi(group)) putLSRange.run(taiKhoan, folder, group, floor, revision, before);
        },
        boPhamViLS(group) {
          if (scopeDaDoi(group)) return;
          clearLSRanges.run(taiKhoan, group, before, revision);
          putScopeRevision.run(taiKhoan, group, revision);
        },
        batDauLaiPhamVi() {
          tx.boPhamViLS("95");
          clearPages.run(taiKhoan);
          putScopeRevision.run(taiKhoan, "", revision);
        },
        doiSoatTrang(folder, upper, floor, ids) {
          if (scopeDaDoi("")) return;
          flush();
          const threads = records.get("thread");
          if (reconcile.run(revision, taiKhoan, folder, epoch, floor, upper, JSON.stringify([...ids]), before).changes && threads) {
            cached -= threads.size;
            records.delete("thread");
          }
        },
      };
      const result = chay(tx);
      flush();
      for (const [group, sequence] of changedCursors) {
        putCursor.run(taiKhoan, group, cursors.get(group));
        trimCursors.run(taiKhoan, group, sequence - 1023);
      }
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };
}

module.exports = { taoGiaoDich };
