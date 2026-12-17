// Mỗi trường dùng số trường, kiểu và quy tắc của Protobuf.

function kieuTin(cacTruong, loaiTruong) {
  const fields = {};
  for (const [ten, moTa] of Object.entries(cacTruong)) {
    const [id, type, rule] = loaiTruong ? [moTa, loaiTruong[ten]] : moTa;
    fields[ten] = rule ? { id, type, rule } : { id, type };
  }
  return { edition: "proto2", fields };
}

const kieuEnum = (values) => ({ edition: "proto2", values });

function kieuMotTrong(cacTruong, tenNhom, luaChon = Object.keys(cacTruong)) {
  return { ...kieuTin(cacTruong), oneofs: { [tenNhom]: { oneof: luaChon } } };
}

module.exports = { kieuTin, kieuEnum, kieuMotTrong };
