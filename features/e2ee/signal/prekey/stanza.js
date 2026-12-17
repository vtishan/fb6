const { maHoaSo } = require("../../../../shared/data");

function nut(tag, content) {
  return { tag, content };
}

function nutKhoa(tag, key) {
  const content = [
    nut("id", maHoaSo(key.id, 3)),
    nut("value", Buffer.from(key.publicKey, "base64")),
  ];
  if (key.signature) content.push(nut("signature", Buffer.from(key.signature, "base64")));
  return nut(tag, content);
}

const nutRegistration = ({ registrationId }) => nut("registration", maHoaSo(registrationId, 4));
const nutIdentity = ({ identityKey }) =>
  nut("identity", Buffer.from(identityKey.publicKey, "base64"));

module.exports = { nut, nutKhoa, nutRegistration, nutIdentity };
