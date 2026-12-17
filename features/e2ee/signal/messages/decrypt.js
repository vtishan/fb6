const {
  createAddress,
  decrypt,
  groupDecrypt,
  processSenderKeyDistribution,
} = require("libsignal");
const { xemByte } = require("../../../../shared/data");
const { cacNut } = require("../../protocol/wap/stanza");
const { taoSignalStore } = require("../store/adapter");
const { cachDocTin, khoaStanzaTin, mauJidThietBi } = require("./stanza");
const { docNoiDung } = require("./payload");
const { tinDaLuu, luuTinCho } = require("./outbox");

const thuTu = new Map([
  ["pkmsg", 0],
  ["msg", 1],
  ["skmsg", 2],
]);
const dinhDang = { sessionFormat: "native", senderKeyFormat: "native" };

async function giaiMaTin(stanza, thietBi, kho) {
  const context = cachDocTin(stanza, thietBi);
  const idTin = khoaStanzaTin(context);
  const daLuu = tinDaLuu(kho, idTin, context);
  if (daLuu) return daLuu;
  const cacPhan = cacNut(stanza);
  const participants = cacPhan.find((nut) => nut.tag === "participants");
  const cuaMinh = cacNut(participants)
    .filter((nut) => {
      if (nut.tag !== "to") return false;
      const jid = mauJidThietBi.exec(nut.attrs?.jid ?? "");
      return (
        jid?.[1] === String(thietBi.userId) &&
        Number(jid[2]) === Number(thietBi.wa_device_id || 1)
      );
    })
    .flatMap(cacNut);
  const envelopes = [...cuaMinh, ...cacPhan].filter(
    (child) =>
      child.tag === "enc" && Buffer.isBuffer(child.content) && thuTu.has(child.attrs.type),
  );
  if (!envelopes.length) return { context, unavailable: true };
  envelopes.sort((a, b) => thuTu.get(a.attrs.type) - thuTu.get(b.attrs.type));
  const address = createAddress(context.sender.userId, context.sender.device);
  try {
    return await kho.capNhat(async (giaoDich) => {
      const daLuu = tinDaLuu(giaoDich, idTin, context);
      if (daLuu) return daLuu;
      const store = taoSignalStore(thietBi, giaoDich);
      const cacTin = new Map();
      let daGiaiMa = false;
      for (const [index, { attrs, content }] of envelopes.entries()) {
        const { type, v: version } = attrs;
        let plaintext;
        try {
          if (type === "skmsg") {
            if (!context.isGroup) throw new Error("Stanza skmsg thiếu địa chỉ nhóm Messenger.");
            plaintext = await groupDecrypt(store, context.from, address, content, dinhDang);
          } else {
            plaintext = await decrypt(store, address, { type, ciphertext: content }, dinhDang);
          }
        } catch (loi) {
          if (
            loi.code === "DUPLICATE_MESSAGE" &&
            (daGiaiMa || (context.isGroup && index + 1 < envelopes.length))
          )
            continue;
          loi.retryTin = { context, count: Number(attrs.count ?? 0) };
          throw loi;
        }
        daGiaiMa = true;
        const { message, distribution } = docNoiDung(plaintext, version, context.appdata);
        if (distribution) {
          if (
            !context.isGroup ||
            ![context.threadId, context.from].includes(distribution.groupId) ||
            !distribution.message.length
          ) {
            throw new Error("Sender key distribution sai nhóm hoặc thiếu khóa.");
          }
          await processSenderKeyDistribution(
            store,
            context.from,
            address,
            distribution.message,
            dinhDang,
          );
        }
        const bytes =
          version === "3"
            ? message.payload?.applicationPayload?.payload
            : !distribution && xemByte(plaintext);
        if (bytes?.length) {
          const key = xemByte(bytes).toString("base64");
          if (!cacTin.has(key))
            cacTin.set(key, {
              version,
              message,
              payload: xemByte(plaintext).toString("base64"),
            });
        }
      }
      if (!daGiaiMa) return { context, duplicate: true };
      return luuTinCho(giaoDich, idTin, context, cacTin);
    });
  } catch (loi) {
    if (loi.code === "DUPLICATE_MESSAGE") return { context, duplicate: true };
    loi.contextTin = context;
    throw loi;
  }
}

module.exports = { giaiMaTin };
