const { createHash, createHmac, randomBytes, randomInt } = require("node:crypto");
const { addressToString, encrypt, groupEncrypt, hasSession, processPreKeyBundle } = require("libsignal");
const { taoSignalStore, khoaCongKhai } = require("../../../e2ee/signal/store/adapter");
const { mauJidMessenger, taoMaTin } = require("../../../e2ee/protocol/wap/stanza");
const { wire } = require("../../../e2ee/protocol/protobuf/wire");
const { idUser, jidDichE2EE } = require("../addressing");
const { doiPhanHoi } = require("../transport");
const { layThietBiNhan, layKhoa } = require("./recipients");

const consumerType = wire.lookupType("ConsumerApplication");
const armadilloType = wire.lookupType("ArmadilloApplication");
const appType = wire.lookupType("MessageApplication");
const transportType = wire.lookupType("MessageTransport");
const dinhDang = { sessionFormat: "native", senderKeyFormat: "native" };

async function phatPayloadE2EE(kenh, payload, {
  threadID, isGroup, signal, attrs: thuocTinh, metadata, maHoaNhom = true, luuTheoMa, armadillo = false,
}) {
  const { transport, gui, kho, thietBi, sender, layThanhVien } = kenh;
  const { userId } = thietBi;
  const jidCuaMinh = `${userId}:${sender.deviceId}@msgr`;
  threadID = String(threadID ?? "");
  const target = jidDichE2EE(threadID, isGroup);
  signal = signal ? AbortSignal.any([transport.signal, signal]) : transport.signal;
  signal.throwIfAborted();
  const thanhVien = isGroup ? await layThanhVien(threadID, signal) : [threadID];
  const cacUser = [...new Set([userId, ...thanhVien])];
  if (cacUser.some((uid) => typeof uid !== "string" || !idUser.test(uid))) {
    throw new Error("Messenger trả mã thành viên E2EE không hợp lệ.");
  }
  const thietBiNhan = await layThietBiNhan(kenh, cacUser, jidCuaMinh, signal);
  const daCoThietBi = new Set(thietBiNhan.map(({ uid }) => uid));
  if (!thietBiNhan.length || cacUser.some((uid) => uid !== userId && !daCoThietBi.has(uid))) {
    throw new Error("Messenger không trả thiết bị E2EE của người nhận.");
  }
  const thieuKhoa = await kho.capNhat(async (giaoDich) => {
    const store = taoSignalStore(thietBi, giaoDich);
    const thieu = [];
    for (const thietBi of thietBiNhan) {
      const { address } = thietBi;
      if (!await hasSession(store, address)) thieu.push(thietBi);
    }
    return thieu;
  });
  const bundles = await layKhoa(kenh, thieuKhoa, signal);
  const frankingKey = randomBytes(32);
  const bytes = (armadillo ? armadilloType : consumerType).encode({ payload }).finish();
  const subProtocol = armadillo ? "armadillo" : "consumerMessage";
  const app = appType.encode({
    payload: { subProtocol: { [subProtocol]: { payload: bytes, version: 1 } } },
    metadata: { ...metadata, frankingKey, frankingVersion: 0 },
  }).finish();
  const frankingTag = createHmac("sha256", frankingKey).update(app).digest();
  function noiDung(uid, distribution) {
    const paddingLength = randomInt(1, 17);
    return transportType.encode({
      protocol: {
        integral: {
          padding: Buffer.alloc(paddingLength, paddingLength),
          ...(uid === userId && !isGroup && { dsm: { destinationJid: target } }),
        },
        ...(distribution && { ancillary: { skdm: { groupId: target, message: distribution } } }),
      },
      ...(!distribution && { payload: { applicationPayload: { payload: app, version: 3 } } }),
    }).finish();
  }
  const id = taoMaTin();
  const content = await kho.capNhat(async (giaoDich) => {
    const store = taoSignalStore(thietBi, giaoDich);
    const tinNhom = isGroup && maHoaNhom ? await groupEncrypt(store, target, sender, noiDung(), dinhDang) : null;
    const participants = [];
    let coPrekey = false;
    for (const { jid, uid, address, identityKey } of thietBiNhan) {
      signal.throwIfAborted();
      if (!store.isTrustedIdentity(addressToString(address), identityKey)) {
        throw new Error(`Khóa định danh E2EE của ${jid} đã thay đổi.`);
      }
      const bundle = bundles.get(jid);
      if (bundle && !await hasSession(store, address)) await processPreKeyBundle(store, address, bundle, dinhDang);
      const { type, ciphertext } = await encrypt(store, address,
        noiDung(uid, tinNhom?.senderKeyDistributionMessage), dinhDang);
      if (type === "pkmsg") coPrekey = true;
      participants.push({ tag: "to", attrs: { jid }, content: [
        { tag: "enc", attrs: { type, v: "3" }, content: ciphertext },
      ] });
    }
    if (luuTheoMa) giaoDich.ghi(luuTheoMa.nhom, id, luuTheoMa.giaTri);
    return [
      { tag: "franking", content: [{ tag: "franking_tag", content: frankingTag }] },
      { tag: "participants", content: participants },
      ...(isGroup ? [{ tag: "enc", attrs: { type: "skmsg", v: "3" }, content: tinNhom?.ciphertext }] : []),
      ...(coPrekey ? [{ tag: "device-identity", content: khoaCongKhai(thietBi.identityKey.publicKey) }] : []),
    ];
  });
  const attrs = { ...thuocTinh, id, to: target };
  if (isGroup) {
    const jids = [jidCuaMinh, ...thietBiNhan.map(({ jid }) => jid)].sort();
    attrs.phash = "2:" + createHash("sha256").update(jids.join("")).digest().subarray(0, 6).toString("base64");
  }
  await doiPhanHoi(transport, gui, { tag: "message", attrs, content }, ({ tag, attrs: ack }) => {
    if (tag !== "ack" || ack.class !== "message" || ack.id !== id) return false;
    if (ack.from !== target && (isGroup || mauJidMessenger.exec(ack.from)?.[1] !== threadID)) return false;
    if (ack.error || ack.application_error) {
      throw new Error(`Messenger từ chối tác vụ E2EE (mã ${ack.error || ack.application_error}).`);
    }
    if (ack.phash && attrs.phash && ack.phash !== attrs.phash) {
      throw new Error("Danh sách thiết bị nhóm E2EE đã thay đổi.");
    }
    return true;
  }, signal);
  return id;
}

module.exports = { phatPayloadE2EE };
