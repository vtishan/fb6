const { createAddress } = require("libsignal");
const { cacNut, mauJidMessenger, timNut } = require("../../../e2ee/protocol/wap/stanza");
const { goiIq } = require("../transport");

function docBytes(stanza, tag, doDai) {
  const bytes = timNut(stanza, tag)?.content;
  if (!Buffer.isBuffer(bytes) || bytes.length !== doDai) {
    throw new Error(`Messenger trả ${tag} không hợp lệ trong danh sách khóa E2EE.`);
  }
  return bytes;
}

function docKhoa(node) {
  return {
    keyId: docBytes(node, "id", 3).readUIntBE(0, 3),
    publicKey: Buffer.concat([Buffer.of(5), docBytes(node, "value", 32)]),
  };
}

async function layThietBiNhan(kenh, cacUser, jidCuaMinh, signal) {
  const ketQua = new Map();
  for (let i = 0; i < cacUser.length; i += 25) {
    const userIDs = cacUser.slice(i, i + 25);
    const phanHoi = await goiIq(kenh, "fbid:devices", [{ tag: "users", content: userIDs.map((uid) => ({
      tag: "user", attrs: { jid: `${uid}@msgr` },
    })) }], signal);
    const rows = cacNut(timNut(phanHoi, "users"));
    for (const uid of userIDs) {
      const user = rows.find((row) => row.tag === "user" && mauJidMessenger.exec(row.attrs.jid)?.[1] === uid);
      const danhSach = user && timNut(user, "devices");
      if (!danhSach) throw new Error(`Messenger thiếu danh sách thiết bị E2EE của ${uid}.`);
      for (const node of cacNut(danhSach)) {
        if (node.tag !== "device") continue;
        const device = Number(node.attrs.id);
        if (!Number.isInteger(device) || device < 1 || device > 999) {
          throw new Error("Messenger trả mã thiết bị E2EE không hợp lệ.");
        }
        const jid = `${uid}:${device}@msgr`;
        if (jid !== jidCuaMinh) ketQua.set(jid, {
          jid, uid, address: createAddress(uid, device),
          identityKey: Buffer.concat([Buffer.of(5), docBytes(node, "identity", 32)]),
        });
      }
    }
  }
  return [...ketQua.values()];
}

async function layKhoa(kenh, cacThietBi, signal) {
  const bundles = new Map();
  if (!cacThietBi.length) return bundles;
  const phanHoi = await goiIq(kenh, "encrypt", [{ tag: "key", content: cacThietBi.map(({ jid }) => ({
    tag: "user", attrs: { jid },
  })) }], signal);
  const rows = cacNut(timNut(phanHoi, "list"));
  const theoJid = new Map(rows.filter((row) => row.tag === "user").map((row) => [row.attrs.jid, row]));
  for (const { jid, identityKey } of cacThietBi) {
    const row = theoJid.get(jid);
    const skey = row && timNut(row, "skey");
    if (!skey || !docBytes(row, "identity", 32).equals(identityKey.subarray(1))) {
      throw new Error(`Messenger thiếu bộ khóa E2EE hợp lệ của ${jid}.`);
    }
    const key = timNut(row, "key");
    bundles.set(jid, {
      registrationId: docBytes(row, "registration", 4).readUInt32BE(),
      identityKey,
      signedPreKey: { ...docKhoa(skey), signature: docBytes(skey, "signature", 64) },
      ...(key && { preKey: docKhoa(key) }),
    });
  }
  return bundles;
}

module.exports = { layThietBiNhan, layKhoa };
