const { xemByte } = require("../../../../shared/data");

function khoaCongKhai(base64) {
  return Buffer.concat([Buffer.of(5), Buffer.from(base64, "base64")]);
}

function capKhoa(key) {
  return {
    public: khoaCongKhai(key.publicKey),
    private: Buffer.from(key.privateKey, "base64"),
  };
}

function asBytes(value) {
  if (value == null) return null;
  return typeof value === "string" ? Buffer.from(value, "base64") : xemByte(value);
}

function taoSignalStore(thietBi, { doc, ghi }) {
  const { signedPreKey, identityKey, registrationId } = thietBi;
  const load = (nhom, id) => asBytes(doc(nhom, id));
  return {
    getLocalIdentity: () => ({ identityKeyPair: capKhoa(identityKey), registrationId }),
    loadSession: (id) => load("sessions", id),
    loadIdentity: (id) => load("identities", id),
    loadSenderKey: (id) => load("senderKeys", id),
    loadPreKey(id) {
      const khoa = doc("preKeys", id);
      return khoa ? capKhoa(khoa) : null;
    },
    loadSignedPreKey: (id) =>
      id === signedPreKey.id
        ? {
            keyPair: capKhoa(signedPreKey),
            signature: asBytes(signedPreKey.signature),
          }
        : null,
    isTrustedIdentity(id, publicKey) {
      const saved = load("identities", id);
      return saved == null || saved.equals(publicKey);
    },
    commit(writes) {
      for (const name of ["sessions", "identities", "senderKeys"]) {
        for (const [id, value] of Object.entries(writes[name] ?? {})) {
          ghi(name, id, value == null ? undefined : asBytes(value).toString("base64"));
        }
      }
      const cacId = Object.keys(writes.preKeys ?? {});
      if (cacId.length) {
        for (const id of cacId) ghi("preKeys", id, undefined);
        const prekeys = doc("meta", "prekeys");
        const pending = prekeys.pending.filter((id) => !Object.hasOwn(writes.preKeys, id));
        if (pending.length !== prekeys.pending.length)
          ghi("meta", "prekeys", { ...prekeys, pending });
      }
    },
  };
}

module.exports = { taoSignalStore, khoaCongKhai };
