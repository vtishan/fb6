const { taoCapKhoa } = require("../../connection/device/identity");

const prekeyToiDa = 0xfffffe;

function themPrekey(prekeys, { doc, ghi }) {
  let id;
  do {
    id = prekeys.next;
    prekeys.next = id === prekeyToiDa ? 1 : id + 1;
  } while (doc("preKeys", id));
  const khoa = { id, ...taoCapKhoa() };
  ghi("preKeys", id, khoa);
  return khoa;
}

function suaPrekeys(kho, sua) {
  return kho.capNhat((giaoDich) => {
    const prekeys = giaoDich.doc("meta", "prekeys");
    const ketQua = sua(prekeys, giaoDich);
    giaoDich.ghi("meta", "prekeys", prekeys);
    return ketQua;
  });
}

module.exports = { themPrekey, suaPrekeys };
