const { tachKhung } = require("../frames");

const loaiKhung = {
  rong: 2,
  thamDo: 9,
  phanHoi: 10,
  xacNhan: 12,
  duLieu: 13,
  dongLuong: 14,
  moLuong: 15,
  dongCoLyDo: 16,
};
const coXacNhan = 0x8000;

function coDau(loai) {
  if (loai === loaiKhung.rong || loai === loaiKhung.thamDo || loai === loaiKhung.phanHoi) return 1;
  if (loai === loaiKhung.dongLuong) return 3;
  if (loai >= loaiKhung.xacNhan && loai <= loaiKhung.dongCoLyDo) return 6;
  return 0;
}

function coKhung(bytes, dau, co) {
  return co === 6 ? co + bytes.readUIntLE(dau + 3, 3) : co;
}

function docKhungNhan(ketNoi, guiKhung, xuLy, dongLuong) {
  return tachKhung(coDau, coKhung, (khung, dau, co) => {
    const loai = khung[dau];
    if (loai === loaiKhung.dongLuong || loai === loaiKhung.dongCoLyDo) {
      return dongLuong?.(khung.readUInt16LE(dau + 1));
    }
    if (loai !== loaiKhung.duLieu || co < 8) return;

    const luong = khung.readUInt16LE(dau + 1);
    const xacNhan = khung.readUInt16LE(dau + 6);
    const json = khung.toString("utf8", dau + 8, dau + co);
    const sauKhiNhan = xuLy(luong, json, co - 8);
    if (sauKhiNhan === false) return ketNoi.readyState === 1;
    if ((xacNhan & coXacNhan) && ketNoi.readyState === 1) {
      guiKhung(taoKhungAck(luong, xacNhan & ~coXacNhan));
    }
    if (typeof sauKhiNhan === "function") sauKhiNhan();
    return ketNoi.readyState === 1;
  });
}

function ghiDau(khung, dau, loai, luong, co) {
  khung[dau] = loai;
  khung.writeUInt16LE(luong, dau + 1);
  khung.writeUIntLE(co, dau + 3, 3);
}

function taoKhungAck(luong, xacNhan) {
  const khung = Buffer.allocUnsafe(8);
  ghiDau(khung, 0, loaiKhung.xacNhan, luong, 2);
  khung.writeUInt16LE(xacNhan, 6);
  return khung;
}

function taoKhungDongLuong(luong) {
  return Buffer.of(loaiKhung.dongLuong, luong & 0xff, luong >> 8);
}

function taoKhungGui(maUngDung, luong, type, noiDung, requestID = luong + 1, deviceID) {
  const json = JSON.stringify({
    app_id: maUngDung,
    payload: JSON.stringify(noiDung),
    request_id: requestID,
    type,
    ...(deviceID && { device_id: deviceID }),
  });
  const doDai = Buffer.byteLength(json);
  const khung = Buffer.allocUnsafe(16 + doDai);
  ghiDau(khung, 0, loaiKhung.moLuong, luong, 2);
  khung.write("{}", 6);
  ghiDau(khung, 8, loaiKhung.duLieu, luong, doDai + 2);
  khung.writeUInt16LE(type === 4 ? 0 : coXacNhan, 14);
  khung.write(json, 16);
  return khung;
}

module.exports = { loaiKhung, docKhungNhan, taoKhungGui, taoKhungDongLuong };
