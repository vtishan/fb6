const { docMa, thamSo, laThanhVienHienTai } = require("../../protocol/payload");
const { docDanhSachThanhVien } = require("../../mailbox/records/members");
const { docLoai } = require("../../mailbox/thread-types");
const { soDuong } = require("../../../../shared/data");
const { taoThongTin } = require("../../../../shared/delta");

const soGoiCho = 4;

function layHopThu(trangThai) {
  return (trangThai.hopThu ??= {
    nhom: new Map(),
    nhomTheoPhieu: new Map(),
    capNhat: new Map(),
    thuTuGoi: 0,
  });
}

function resetHopThu(trangThai) {
  const { hopThu } = trangThai;
  if (!hopThu) return;
  hopThu.nhom.clear();
  hopThu.capNhat.clear();
  hopThu.thuTuGoi = 0;
}

function docNhom(hopThu, threadID) {
  let nhom = hopThu.nhom.get(threadID);
  if (!nhom) {
    nhom = { isGroup: nhom };
    hopThu.nhom.set(threadID, nhom);
  }
  return nhom;
}

function thongTinNhom(threadID, nhom, macDinhNhom = false, senderID, messageID, timestamp) {
  const isGroup = nhom === false ? false : (nhom?.isGroup ?? macDinhNhom);
  return taoThongTin(threadID, isGroup, senderID, messageID, timestamp, isGroup && nhom?.thanhVien);
}

function themThanhVien(nhom, id) {
  if (id && nhom.isGroup !== false && !nhom.duThanhVien && !nhom.daRoi?.has(id)) {
    (nhom.thanhVien ??= new Set()).add(id);
  }
}

function napThanhVien(lenh, hopThu, danhSachThanhVien) {
  let thanhVienNhom;
  for (const thuTuc of lenh) {
    if (thuTuc[1] !== "deleteThenInsertThread" || !docLoai(thamSo(thuTuc, 9)).isGroup) continue;
    const threadID = docMa(thuTuc, 7);
    const soLuong = soDuong(thamSo(thuTuc, 77));
    if (threadID && soLuong) {
      (thanhVienNhom ??= new Map()).set(threadID, soLuong);
    }
  }
  if (!thanhVienNhom) return;
  danhSachThanhVien ??= docDanhSachThanhVien(lenh);
  for (const [threadID, soLuong] of thanhVienNhom) {
    const thanhVien = danhSachThanhVien.get(threadID);
    if (thanhVien?.size === soLuong) {
      Object.assign(docNhom(hopThu, threadID), {
        thanhVien: new Set(thanhVien.keys()), duThanhVien: true, daRoi: undefined,
      });
    }
  }
}

function doiLoaiNhom(hopThu, threadID, loai) {
  const { isGroup } = docLoai(loai);
  if (isGroup === true) docNhom(hopThu, threadID).isGroup = true;
  else if (isGroup === false) hopThu.nhom.set(threadID, false);
}

function doiThanhVien(hopThu, threadID, thuTuc) {
  const id = docMa(thuTuc, 1);
  if (!id || hopThu.nhom.get(threadID) === false) return;
  const nhom = docNhom(hopThu, threadID);
  nhom.isGroup = true;
  if (laThanhVienHienTai(thuTuc)) {
    if (nhom.daRoi?.delete(id) && !nhom.daRoi.size) nhom.daRoi = undefined;
    (nhom.thanhVien ??= new Set()).add(id);
  } else {
    nhom.thanhVien?.delete(id);
    if (!nhom.duThanhVien) (nhom.daRoi ??= new Set()).add(id);
  }
}

module.exports = {
  layHopThu, resetHopThu, soGoiCho, docNhom, thongTinNhom, themThanhVien,
  napThanhVien, doiLoaiNhom, doiThanhVien,
};
