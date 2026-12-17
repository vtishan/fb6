const { randomInt, randomUUID } = require("node:crypto");
const { calculateSignature, generateKeyPair, verifySignature } = require("libsignal/curve");
const { xemByte } = require("../../../../shared/data");
const { khoaCongKhai } = require("../../signal/store/adapter");
const { docTepJson } = require("../../signal/store/json-files");

function taoCapKhoa() {
  const capKhoa = generateKeyPair();
  return {
    publicKey: xemByte(capKhoa.public).toString("base64", 1),
    privateKey: xemByte(capKhoa.private).toString("base64"),
  };
}

function taoThietBi(userId) {
  const identityKey = taoCapKhoa();
  const signedPreKey = { id: 1, ...taoCapKhoa() };
  const chuKy = calculateSignature(
    Buffer.from(identityKey.privateKey, "base64"),
    khoaCongKhai(signedPreKey.publicKey),
  );
  signedPreKey.signature = Buffer.from(chuKy).toString("base64");
  return {
    version: 1,
    userId,
    deviceUUID: randomUUID(),
    registrationId: randomInt(1, 16384),
    authKey: taoCapKhoa(),
    identityKey,
    signedPreKey,
    wa_device_id: null,
  };
}

function laBase64(giaTri, doDai) {
  if (typeof giaTri !== "string") return false;
  const bytes = Buffer.from(giaTri, "base64");
  return bytes.length === doDai && bytes.toString("base64") === giaTri;
}

function laSoHopLe(giaTri, lonNhat) {
  return Number.isInteger(giaTri) && giaTri >= 1 && giaTri <= lonNhat;
}

async function docThietBi(tep, userId) {
  const thietBi = await docTepJson(tep);
  if (thietBi === undefined) return null;
  if (
    thietBi?.version !== 1 ||
    thietBi.userId !== userId ||
    typeof thietBi.deviceUUID !== "string" ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(thietBi.deviceUUID) ||
    !laSoHopLe(thietBi.registrationId, 16383) ||
    !laSoHopLe(thietBi.signedPreKey?.id, 0xffffff) ||
    !laBase64(thietBi.signedPreKey.signature, 64) ||
    ![thietBi.authKey, thietBi.identityKey, thietBi.signedPreKey].every(
      (khoa) => laBase64(khoa?.publicKey, 32) && laBase64(khoa?.privateKey, 32),
    ) ||
    (thietBi.wa_device_id !== null && !laSoHopLe(thietBi.wa_device_id, 0xffffffff))
  ) {
    throw new Error("Tệp thiết bị E2EE không hợp lệ hoặc sai tài khoản.");
  }
  if (
    !verifySignature(
      Buffer.from(thietBi.identityKey.publicKey, "base64"),
      khoaCongKhai(thietBi.signedPreKey.publicKey),
      Buffer.from(thietBi.signedPreKey.signature, "base64"),
    )
  ) {
    throw new Error("Chữ ký signed prekey trong tệp thiết bị E2EE không hợp lệ.");
  }
  return thietBi;
}

module.exports = { taoCapKhoa, taoThietBi, docThietBi, laSoHopLe };
