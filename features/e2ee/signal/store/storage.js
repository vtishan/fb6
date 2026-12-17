const { chuanBiTep } = require("./json-files");
const { khoaTep, moSqlite, giaoDich } = require("./sqlite");
const { napTrangThaiSignal } = require("./legacy-state");

const gioiHanSeen = 2048;

async function moKhoSignal(thietBi, { storeDir } = {}) {
  const tep = await chuanBiTep(thietBi.userId, storeDir, `.${thietBi.deviceUUID}.signal`);
  const moKhoa = await khoaTep(tep);
  let db;
  try {
    db = await moSqlite(tep.replace(/\.json$/, ".sqlite"));
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS records (
        bucket TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (bucket, id)
      );
      CREATE TABLE IF NOT EXISTS seen (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE);
    `);
    const doc = db.prepare("SELECT value FROM records WHERE bucket = ? AND id = ?");
    const dongSau = db.prepare(
      "SELECT rowid, id, value FROM records WHERE bucket = ? AND rowid > ? ORDER BY rowid LIMIT 1",
    );
    const ghi = db.prepare(
      "INSERT INTO records VALUES (?, ?, ?) ON CONFLICT(bucket, id) DO UPDATE SET value = excluded.value",
    );
    const xoa = db.prepare("DELETE FROM records WHERE bucket = ? AND id = ?");
    const docSeen = db.prepare("SELECT 1 FROM seen WHERE id = ?");
    const ghiSeen = db.prepare("INSERT OR IGNORE INTO seen (id) VALUES (?)");
    const xoaSeen = db.prepare("DELETE FROM seen WHERE seq <= ?");
    const ghiDong = (nhom, id, giaTri) => ghi.run(nhom, id, JSON.stringify(giaTri));
    const docJsonDong = (nhom, id) => {
      const dong = doc.get(nhom, String(id));
      return dong && JSON.parse(dong.value);
    };
    const daNhan = (id) => Boolean(docSeen.get(id));
    await napTrangThaiSignal(db, tep, thietBi.deviceUUID, {
      docJsonDong,
      ghiDong,
      ghiSeen,
      gioiHanSeen,
    });

    let hangDoi = Promise.resolve();
    let daDong;
    return {
      doc: docJsonDong,
      daNhan,
      *lietKe(nhom) {
        let moc = 0;
        let dong;
        while ((dong = dongSau.get(nhom, moc))) {
          moc = dong.rowid;
          yield [dong.id, JSON.parse(dong.value)];
        }
      },
      capNhat(sua) {
        if (daDong) throw new Error("Kho E2EE đã đóng.");
        const thaoTac = hangDoi.then(async () => {
          const cacSua = new Map();
          const dauNhan = new Set();
          const ketQua = await sua({
            doc(nhom, id) {
              id = String(id);
              const thayDoi = cacSua.get(nhom);
              return thayDoi?.has(id) ? thayDoi.get(id) : docJsonDong(nhom, id);
            },
            ghi(nhom, id, giaTri) {
              id = String(id);
              const thayDoi = cacSua.get(nhom);
              if (thayDoi) thayDoi.set(id, giaTri);
              else cacSua.set(nhom, new Map([[id, giaTri]]));
            },
            daNhan,
            danhDau: (id) => dauNhan.add(id),
          });
          if (cacSua.size || dauNhan.size)
            giaoDich(db, () => {
              for (const [nhom, thayDoi] of cacSua) {
                for (const [id, giaTri] of thayDoi) {
                  if (giaTri === undefined) xoa.run(nhom, id);
                  else ghiDong(nhom, id, giaTri);
                }
              }
              let moc;
              for (const id of dauNhan) {
                const { changes, lastInsertRowid } = ghiSeen.run(id);
                if (changes) moc = lastInsertRowid;
              }
              if (moc !== undefined) xoaSeen.run(moc - gioiHanSeen);
            });
          return ketQua;
        });
        hangDoi = thaoTac.catch(() => {});
        return thaoTac;
      },
      close() {
        return (daDong ??= hangDoi.then(() => {
          try {
            db.close();
          } finally {
            moKhoa();
          }
        }));
      },
    };
  } catch (loi) {
    try {
      db?.close();
    } finally {
      moKhoa();
    }
    throw loi;
  }
}

module.exports = { moKhoSignal };
