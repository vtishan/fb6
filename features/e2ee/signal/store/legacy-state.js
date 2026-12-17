const { docTepJson } = require("./json-files");
const { giaoDich } = require("./sqlite");

async function napTrangThaiSignal(
  db,
  tep,
  deviceUUID,
  { docJsonDong, ghiDong, ghiSeen, gioiHanSeen },
) {
  const dinhDanh = docJsonDong("meta", "device");
  if (dinhDanh === undefined) {
    const cu = await docTepJson(tep);
    const prekeys = cu?.prekeys ?? { next: 1, pending: [], uploaded: false, keys: {} };
    if (
      cu !== undefined &&
      (cu?.version !== 1 ||
        cu.deviceUUID !== deviceUUID ||
        !cu.prekeys ||
        !Number.isInteger(prekeys.next) ||
        prekeys.next < 1 ||
        prekeys.next >= 0xffffff ||
        !Array.isArray(prekeys.pending) ||
        typeof prekeys.uploaded !== "boolean" ||
        !prekeys.keys)
    ) {
      throw new Error("Tệp trạng thái E2EE không hợp lệ hoặc sai thiết bị.");
    }
    giaoDich(db, () => {
      const { keys, ...meta } = prekeys;
      ghiDong("meta", "device", deviceUUID);
      ghiDong("meta", "prekeys", meta);
      for (const [nhom, cacBan] of Object.entries({
        preKeys: keys,
        sessions: cu?.sessions,
        identities: cu?.identities,
        senderKeys: cu?.senderKeys,
        outbox: cu?.outbox,
      })) {
        for (const [id, giaTri] of Object.entries(cacBan ?? {})) ghiDong(nhom, id, giaTri);
      }
      for (const id of (cu?.seen ?? []).slice(-gioiHanSeen)) ghiSeen.run(id);
    });
  } else if (dinhDanh !== deviceUUID) {
    throw new Error("Kho Signal E2EE sai thiết bị.");
  }
}

module.exports = { napTrangThaiSignal };
