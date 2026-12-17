const { tachKhung } = require("../../../../shared/frames");
const { kichThuocToiDa } = require("./constants");

const PROLOGUE = Buffer.from([87, 65, 6, 3]);
const rong = Buffer.alloc(0);

function taoKhung(bytes, prologue = rong) {
  if (!bytes.length || bytes.length > kichThuocToiDa)
    throw new Error("Kích thước frame E2EE không hợp lệ.");
  const frame = Buffer.allocUnsafe(prologue.length + 3 + bytes.length);
  frame.set(prologue);
  frame.writeUIntBE(bytes.length, prologue.length, 3);
  frame.set(bytes, prologue.length + 3);
  return frame;
}

function taoDocKhung(xuLy) {
  return tachKhung(
    () => 3,
    (bytes, dau) => {
      const kichThuoc = bytes.readUIntBE(dau, 3);
      if (!kichThuoc) throw new Error("Frame E2EE rỗng.");
      return kichThuoc + 3;
    },
    (bytes, dau, co) => {
      xuLy(bytes.subarray(dau + 3, dau + co));
    },
  );
}

module.exports = { PROLOGUE, taoDocKhung, taoKhung };
