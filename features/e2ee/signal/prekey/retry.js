const { diaChiTin } = require("../messages/stanza");
const { themPrekey, suaPrekeys } = require("./records");
const { nut, nutKhoa, nutRegistration, nutIdentity } = require("./stanza");

async function taoRetry(stanza, { context, count }, thietBi, kho) {
  if (!Number.isInteger(count) || count < 0 || count >= 5) return;
  const { id, recipient } = context;
  const attrs = { ...diaChiTin(context), type: "retry" };
  if (recipient) attrs.recipient = recipient;
  else if (context.isGroup && context.fromMe) attrs.recipient = `${context.sender.userId}@msgr`;
  const content = [
    { tag: "retry", attrs: { count: String(count + 1), id, t: stanza.attrs.t, v: "1" } },
    nutRegistration(thietBi),
  ];
  if (count >= 1) {
    const khoa = await suaPrekeys(kho, themPrekey);
    content.push(
      nut("keys", [
        nut("type", Buffer.of(5)),
        nutIdentity(thietBi),
        nutKhoa("key", khoa),
        nutKhoa("skey", thietBi.signedPreKey),
      ]),
    );
  }
  return { tag: "receipt", attrs, content };
}

module.exports = { taoRetry };
