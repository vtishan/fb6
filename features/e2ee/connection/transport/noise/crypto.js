const {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  hkdfSync,
} = require("node:crypto");

const spkiX25519 = Buffer.from("302a300506032b656e032100", "hex");
const pkcs8X25519 = Buffer.from("302e020100300506032b656e04220420", "hex");
const rong = Buffer.alloc(0);

function taoKhoaRieng(bytes) {
  if (bytes.length !== 32) throw new Error("Khóa riêng X25519 phải dài 32 byte.");
  return createPrivateKey({
    key: Buffer.concat([pkcs8X25519, bytes]),
    format: "der",
    type: "pkcs8",
  });
}

function khoaCongKhai(privateKey) {
  return createPublicKey(privateKey).export({ format: "der", type: "spki" }).subarray(-32);
}

function tinhBiMat(privateKey, rawPublic) {
  if (rawPublic.length !== 32) throw new Error("Khóa công khai X25519 phải dài 32 byte.");
  const publicKey = createPublicKey({
    key: Buffer.concat([spkiX25519, rawPublic]),
    format: "der",
    type: "spki",
  });
  return diffieHellman({ privateKey, publicKey });
}

function tachKhoa(salt, data = rong) {
  const bytes = Buffer.from(hkdfSync("sha256", data, salt, rong, 64));
  return [bytes.subarray(0, 32), bytes.subarray(32)];
}

function iv(counter) {
  const bytes = Buffer.alloc(12);
  bytes.writeUInt32BE(counter, 8);
  return bytes;
}

function maHoa(key, counter, plaintext, aad = rong) {
  const cipher = createCipheriv("aes-256-gcm", key, iv(counter));
  cipher.setAAD(aad);
  const ciphertext = cipher.update(plaintext);
  cipher.final();
  return Buffer.concat([ciphertext, cipher.getAuthTag()]);
}

function giaiMa(key, counter, ciphertext, aad = rong) {
  if (ciphertext.length < 16) throw new Error("Ciphertext Noise thiếu thẻ xác thực.");
  const cipher = createDecipheriv("aes-256-gcm", key, iv(counter));
  cipher.setAAD(aad);
  cipher.setAuthTag(ciphertext.subarray(-16));
  const plaintext = cipher.update(ciphertext.subarray(0, -16));
  cipher.final();
  return plaintext;
}

module.exports = { taoKhoaRieng, khoaCongKhai, tinhBiMat, tachKhoa, maHoa, giaiMa };
