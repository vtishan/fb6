const { docMa, thamSo, laThanhVienHienTai } = require("../../protocol/payload");
const { laBoolean, soHoacNull, laChuoi } = require("./fields");

const thanhVienDaRoi = { present: false, admin: null, nickname: null };

function docThanhVien(lenh) {
  const state = thamSo(lenh, 11);
  const isAdmin = laBoolean(thamSo(lenh, 6));
  const authority = soHoacNull(thamSo(lenh, 9));
  const nickname = laChuoi(thamSo(lenh, 5));
  return {
    present: laThanhVienHienTai(lenh),
    admin: thamSo(lenh, 13) === true ? true : isAdmin,
    nickname: nickname === undefined && authority != null && state != null ? null : nickname,
    authority,
  };
}

function ghiThanhVien(tx, id, user, patch) {
  const old = tx.doc("member", id, user);
  if (patch.authority != null && old.authority > patch.authority) return;
  if (old.present === false && patch.present) {
    patch = { ...patch, admin: patch.admin ?? null, nickname: patch.nickname ?? null };
  }
  tx.ghi("member", id, patch, user);
}

function suaThanhVien(tx, id, lenh, group) {
  const ten = lenh[1];
  const user = docMa(lenh, 1);
  if (!user) return;
  const value = thamSo(lenh, 2);
  switch (ten) {
    case "addParticipantIdToGroupThread":
      ghiThanhVien(tx, id, user, docThanhVien(lenh));
      break;
    case "removeParticipantFromThread":
      ghiThanhVien(tx, id, user, thanhVienDaRoi);
      break;
    case "updateThreadParticipantAdminStatus":
      if (typeof value === "boolean") ghiThanhVien(tx, id, user, { admin: value });
      break;
    case "updateThreadParticipantNickname":
    case "updateThreadParticipantNicknameV2": {
      // V1 ghi authority 20. Nhóm E2EE dùng V2 để lưu biệt danh đã xác nhận.
      const v2 = ten === "updateThreadParticipantNicknameV2";
      if (v2 || (group !== "95" && tx.doc("thread", id).isE2EE !== true)) {
        ghiThanhVien(tx, id, user, { nickname: laChuoi(value) });
      }
      break;
    }
  }
}

function docDanhSachThanhVien(cacLenh) {
  const danhSach = new Map();
  for (const lenh of cacLenh) {
    if (!laThanhVienHienTai(lenh)) continue;
    const id = docMa(lenh, 0);
    const user = docMa(lenh, 1);
    if (!id || !user) continue;
    if (!danhSach.has(id)) danhSach.set(id, new Map());
    const coAdmin = thamSo(lenh, 13) === true || typeof thamSo(lenh, 6) === "boolean";
    danhSach.get(id).set(user, coAdmin);
  }
  return danhSach;
}

function theoDoiThanhVien(tx, cacLenh) {
  const danhSach = docDanhSachThanhVien(cacLenh);
  const dayDu = new Map();
  const soThanhVien = new Map();

  return {
    danhSach,
    ghiSoLuong(id, lenh) {
      const count = soHoacNull(thamSo(lenh, 77));
      if (count == null) return;
      soThanhVien.set(id, count);
      const users = danhSach.get(id);
      if ((users?.size ?? 0) === count) dayDu.set(id, users ?? new Map());
    },
    xoaThread(id) {
      if (tx.moiHon(tx.docPhienBan("thread", id).deleted)) return;
      for (const [user, member] of tx.thanhVien(id)) {
        if (member.present) tx.ghi("member", id, thanhVienDaRoi, user);
      }
      tx.ghi("thread", id, {
        deleted: true,
        listedEpoch: null,
        membersComplete: false,
        memberEpoch: null,
        memberReset: true,
      });
      dayDu.delete(id);
      soThanhVien.delete(id);
    },
    doiSoat() {
      for (const [id, users] of dayDu) {
        let adminDayDu = true;
        for (const [user, member] of tx.thanhVien(id)) {
          if (!member.present) continue;
          if (!users.has(user)) tx.ghi("member", id, thanhVienDaRoi, user);
          else if (!users.get(user) || typeof member.admin !== "boolean") adminDayDu = false;
        }
        tx.ghi("thread", id, {
          membersComplete: true,
          memberEpoch: adminDayDu ? tx.epoch : null,
          memberReset: true,
        });
      }
      for (const [id, count] of soThanhVien) {
        if (!dayDu.has(id) && tx.demThanhVien(id) !== count) {
          tx.ghi("thread", id, { membersComplete: false, memberEpoch: null });
        }
      }
    },
  };
}

module.exports = { suaThanhVien, theoDoiThanhVien, docDanhSachThanhVien };
