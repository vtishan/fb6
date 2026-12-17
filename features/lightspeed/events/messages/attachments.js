const { docMa, thamSo, lenhTin } = require("../../protocol/payload");
const { taoTep } = require("../../../../shared/delta");

const loaiTep = {
  1: "sticker", 2: "photo", 3: "animated_image", 4: "video", 5: "audio", 6: "file",
  7: "share", 8: "photo", 9: "video", 10: "sticker", 12: "audio", 15: "sticker",
};
const loaiTepGoc = {
  1: "photo", 2: "video", 3: "animated_image", 4: "sticker", 5: "share",
  6: "photo", 7: "photo", 8: "video", 10: "audio", 15: "share",
};
const bangTraLoi = {
  id: 40, maLoai: 39, xem: [31, 36], rong: 33, cao: 34, macDinh: "file", loai: loaiTepGoc,
};

// Chỉ số tham số theo từng thủ tục Lightspeed. URL ưu tiên từ trái sang phải.
const bangTep = new Map([
  ["insertBlobAttachment", {
    khoa: [27, 32], id: 34, maLoai: 29, macDinh: "file", ten: 0,
    url: [3, 4], xem: [8, 9], rong: 14, cao: 15, xemLon: 45,
  }],
  ["insertStickerAttachment", {
    khoa: [14, 18], id: 19, macDinh: "sticker",
    url: [20, 0, 21, 1], xem: [4, 5], rong: 9, cao: 10,
  }],
  ["insertXmaAttachment", {
    khoa: [25, 30], id: 32, maLoai: 27, macDinh: "share", ten: 1,
    url: [57, 4, 54, 55, 5], xem: [8, 9], rong: 13, cao: 14, xemLon: 114, title: 58, description: [63, 59],
  }],
]);
const chiMucTep = Array.from(bangTep, ([lenh, { khoa }]) => [lenh, [...khoa, "tep"]]);

function timGiaTri(lenh, viTri) {
  if (!Array.isArray(viTri)) return viTri == null ? null : thamSo(lenh, viTri) ?? null;
  for (const i of viTri) {
    const giaTri = thamSo(lenh, i);
    if (giaTri != null) return giaTri;
  }
  return null;
}

function docTep(lenh) {
  const chiSo = bangTep.get(lenh[1]) ?? (lenhTin.has(lenh[1]) ? bangTraLoi : undefined);
  if (!chiSo) return;
  const {
    id, maLoai, macDinh, ten, url, xem, rong, cao, xemLon, title, description, loai = loaiTep,
  } = chiSo;
  const ID = docMa(lenh, id);
  const previewUrl = timGiaTri(lenh, xem);
  if (chiSo === bangTraLoi && !ID && !previewUrl) return;
  const type = maLoai == null ? macDinh : loai[Number(thamSo(lenh, maLoai))] ?? macDinh;
  const tep = taoTep(type, {
    ID,
    previewUrl,
    filename: timGiaTri(lenh, ten),
    url: timGiaTri(lenh, url),
    previewWidth: thamSo(lenh, rong),
    previewHeight: thamSo(lenh, cao),
    largePreviewUrl: timGiaTri(lenh, xemLon),
  });
  if (title != null) {
    tep.title = timGiaTri(lenh, title);
    tep.description = timGiaTri(lenh, description);
  }
  return tep;
}

module.exports = { chiMucTep, docTep };
