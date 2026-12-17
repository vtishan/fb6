const { randomInt } = require("node:crypto");

const serverWap = "s.whatsapp.net";
const mauJidMessenger = /^([1-9]\d*)(?::(\d+))?@msgr$/;

function cacNut(nut) {
  return Array.isArray(nut?.content) ? nut.content : [];
}

function timNut(stanza, tag) {
  return Array.isArray(stanza.content)
    ? stanza.content.find((child) => child.tag === tag)
    : undefined;
}

function taoMaIq() {
  const prefix = `${randomInt(65536)}.${randomInt(65536)}-`;
  let counter = 0;
  return () => prefix + ++counter;
}

function taoMaTin() {
  return (
    ((BigInt(Date.now()) << 22n) | BigInt(randomInt(1 << 17))) &
    0x7fff_ffff_ffff_ffffn
  ).toString();
}

function taoIq(type, id, xmlns, content, to = serverWap) {
  return { tag: "iq", attrs: { type, id, xmlns, to }, content };
}

function loaiPhanHoiIq({ tag, attrs }, id, from = serverWap) {
  if (id && tag === "iq" && attrs.id === id && attrs.from === from) return attrs.type;
}

module.exports = {
  cacNut,
  serverWap,
  mauJidMessenger,
  timNut,
  taoMaIq,
  taoMaTin,
  taoIq,
  loaiPhanHoiIq,
};
