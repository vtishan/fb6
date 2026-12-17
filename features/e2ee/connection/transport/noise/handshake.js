const { createHash, generateKeyPairSync } = require("node:crypto");
const { wire } = require("../../../protocol/protobuf/wire");
const { PROLOGUE } = require("../../../protocol/wap/frames");
const { xacThucServer } = require("./certificate");
const { taoKhoaRieng, khoaCongKhai, tinhBiMat, tachKhoa, maHoa, giaiMa } = require("./crypto");

const khoaGoc = Buffer.from(
  "142375574d0a587166aae71ebe516437c4a28b73e3695c6ce1f7f9545da8ee6b",
  "hex",
);
const noiseXX = Buffer.from("Noise_XX_25519_AESGCM_SHA256\0\0\0\0");
const noiseIK = Buffer.from("Noise_IK_25519_AESGCM_SHA256\0\0\0\0");
const noiseFallback = createHash("sha256")
  .update("Noise_XXfallback_25519_AESGCM_SHA256")
  .digest();
const Handshake = wire.lookupType("Handshake");

function moBatTay(
  payload,
  authKey,
  {
    ephemeralKey = generateKeyPairSync("x25519").privateKey,
    rootKey = khoaGoc,
    now = BigInt(Math.floor(Date.now() / 1000)),
    chungChi,
  } = {},
) {
  const clientPublic = khoaCongKhai(ephemeralKey);
  const privateKey = taoKhoaRieng(authKey);
  let serverKey;
  if (chungChi) {
    try {
      const { key, chain } = chungChi;
      const daLuu = Buffer.from(key, "base64");
      xacThucServer(Buffer.from(chain, "base64"), daLuu, rootKey, now);
      serverKey = daLuu;
    } catch {
      // Khóa đã cũ hoặc dữ liệu kho hỏng. Bắt tay XX để lấy chuỗi chứng chỉ mới.
    }
  }
  let hash;
  let salt;
  let key;
  let counter;
  function authenticate(data) {
    hash = createHash("sha256").update(hash).update(data).digest();
  }
  function mixDh(privateKey, publicKey) {
    [salt, key] = tachKhoa(salt, tinhBiMat(privateKey, publicKey));
    counter = 0;
  }
  function decrypt(data) {
    const plaintext = giaiMa(key, counter++, data, hash);
    authenticate(data);
    return plaintext;
  }
  function encrypt(data) {
    const ciphertext = maHoa(key, counter++, data, hash);
    authenticate(ciphertext);
    return ciphertext;
  }

  function khoiTao(mau, khoaMayChu) {
    hash = salt = mau;
    authenticate(PROLOGUE);
    if (khoaMayChu) authenticate(khoaMayChu);
    authenticate(clientPublic);
  }

  function taoPhien(finish, chungChiMoi) {
    const [sendKey, receiveKey] = tachKhoa(salt);
    let sent = 0;
    let received = 0;
    return {
      finish,
      chungChi: chungChiMoi,
      encrypt: (plaintext) => maHoa(sendKey, sent++, plaintext),
      decrypt: (ciphertext) => giaiMa(receiveKey, received++, ciphertext),
    };
  }

  const clientHello = { ephemeral: clientPublic };
  khoiTao(serverKey ? noiseIK : noiseXX, serverKey);
  if (serverKey) {
    mixDh(ephemeralKey, serverKey);
    clientHello.static = encrypt(khoaCongKhai(privateKey));
    mixDh(privateKey, serverKey);
    clientHello.payload = encrypt(payload);
  }
  return {
    ik: Boolean(serverKey),
    hello: Handshake.encode({ clientHello }).finish(),
    hoanTat(bytes) {
      const hello = Handshake.decode(bytes).serverHello;
      if (!hello || hello.ephemeral.length !== 32 || hello.payload.length < 16) {
        throw new Error("ServerHello Noise không hợp lệ.");
      }
      const ik = serverKey && !Object.hasOwn(hello, "static");
      if (!ik && hello.static.length !== 48) {
        throw new Error("ServerHello Noise thiếu khóa tĩnh.");
      }
      if (serverKey && !ik) khoiTao(noiseFallback);
      authenticate(hello.ephemeral);
      mixDh(ephemeralKey, hello.ephemeral);
      if (ik) {
        mixDh(privateKey, hello.ephemeral);
        try {
          decrypt(hello.payload);
        } catch {
          return { thuLai: moBatTay(payload, authKey, { ephemeralKey, rootKey, now }) };
        }
        return taoPhien();
      }
      const serverStatic = decrypt(hello.static);
      mixDh(ephemeralKey, serverStatic);
      const chain = decrypt(hello.payload);
      xacThucServer(chain, serverStatic, rootKey, now);

      const clientStatic = encrypt(khoaCongKhai(privateKey));
      mixDh(privateKey, hello.ephemeral);
      const login = encrypt(payload);
      const finish = Handshake.encode({
        clientFinish: { static: clientStatic, payload: login },
      }).finish();
      return taoPhien(finish, {
        key: serverStatic.toString("base64"),
        chain: chain.toString("base64"),
      });
    },
  };
}

module.exports = { moBatTay };
