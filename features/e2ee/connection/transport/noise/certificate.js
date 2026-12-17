const { verifySignature } = require("libsignal/curve");
const { xemByte } = require("../../../../../shared/data");
const { wire } = require("../../../protocol/protobuf/wire");

const CertChain = wire.lookupType("CertChain");
const CertificateDetails = wire.lookupType("CertificateDetails");

function docChungChi(chungChi, khoaKy, maBenKy, hienTai) {
  if (
    !chungChi?.details.length ||
    chungChi.signature.length !== 64 ||
    !verifySignature(khoaKy, chungChi.details, chungChi.signature)
  ) {
    throw new Error("Chữ ký chứng chỉ Noise không hợp lệ.");
  }
  const chiTiet = CertificateDetails.decode(chungChi.details);
  if (
    !Object.hasOwn(chiTiet, "serial") ||
    !Object.hasOwn(chiTiet, "issuerSerial") ||
    chiTiet.issuerSerial !== maBenKy ||
    chiTiet.key.length !== 32 ||
    (Object.hasOwn(chiTiet, "notBefore") && BigInt(chiTiet.notBefore.toString()) > hienTai) ||
    (Object.hasOwn(chiTiet, "notAfter") && BigInt(chiTiet.notAfter.toString()) < hienTai)
  ) {
    throw new Error("Thông tin chứng chỉ Noise không hợp lệ.");
  }
  return chiTiet;
}

function xacThucServer(bytes, khoaMayChu, khoaGoc, hienTai) {
  const chuoi = CertChain.decode(bytes);
  const trungGian = docChungChi(chuoi.intermediate, khoaGoc, 0, hienTai);
  const mayChu = docChungChi(chuoi.leaf, trungGian.key, trungGian.serial, hienTai);
  if (!xemByte(mayChu.key).equals(khoaMayChu)) {
    throw new Error("Khóa tĩnh của máy chủ không khớp chứng chỉ Noise.");
  }
}

module.exports = { xacThucServer };
