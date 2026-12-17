const { docMa, thamSo, lenhTin } = require("../../protocol/payload");
const { taoChuyenTrangThai } = require("../transitions");
const { ghiContact } = require("./contacts");
const { laChuoi } = require("./fields");
const { ghiMaTin } = require("./message-ids");
const { suaThanhVien, theoDoiThanhVien } = require("./members");
const { ghiPhamVi } = require("./ranges");
const { cotThread, thayThread, suaThread } = require("./threads");

function ghiLenhThread(tx, lenh, group, thanhVien) {
  const ten = lenh[1];
  const cot = Object.hasOwn(cotThread, ten) ? cotThread[ten] : undefined;
  let viTriID = 0;
  if (cot) viTriID = 7;
  else if (ten === "syncUpdateThreadName") viTriID = 1;
  else if (ten === "bumpThread") viTriID = 2;
  const id = docMa(lenh, viTriID);
  if (!id) return;

  if (cot) {
    const patch = thayThread(tx, id, lenh, cot, group);
    if (ten === "deleteThenInsertThread" && patch?.isGroup) thanhVien.ghiSoLuong(id, lenh);
    return;
  }
  switch (ten) {
    case "deleteThread":
      thanhVien.xoaThread(id);
      break;
    case "addParticipantIdToGroupThread":
    case "removeParticipantFromThread":
    case "updateThreadParticipantAdminStatus":
    case "updateThreadParticipantNickname":
    case "updateThreadParticipantNicknameV2":
      suaThanhVien(tx, id, lenh, group);
      break;
    default:
      suaThread(tx, id, lenh);
  }
}

function ghiLenh(tx, cacLenh, group, realtime) {
  const transitions = taoChuyenTrangThai(tx, cacLenh, cotThread, realtime, group);
  const thanhVien = theoDoiThanhVien(tx, cacLenh);
  for (const lenh of cacLenh) {
    transitions.docLenh(lenh);
    const ten = lenh[1];
    if (lenhTin.has(ten)) {
      ghiMaTin(tx, lenh);
      continue;
    }
    switch (ten) {
      case "deleteThenInsertContact":
      case "verifyContactRowExists":
        ghiContact(tx, lenh, ten === "deleteThenInsertContact");
        break;
      case "upsertTheme": {
        const themeID = docMa(lenh, 0);
        // LSUpsertTheme lưu nhãn và URL nền ở đối số 4 và 8.
        if (themeID) {
          tx.ghi("theme", themeID, {
            accessibilityLabel: laChuoi(thamSo(lenh, 4)),
            backgroundUrl: laChuoi(thamSo(lenh, 8)),
          });
        }
        break;
      }
      case "truncateThreadRangeTablesForSyncGroup":
      case "upsertInboxThreadsRange":
      case "upsertSyncGroupThreadsRange":
        ghiPhamVi(tx, lenh);
        break;
      default:
        ghiLenhThread(tx, lenh, group, thanhVien);
    }
  }
  thanhVien.doiSoat();
  return {
    transitions: transitions.xong(),
    pins: transitions.pins,
    ...(!realtime && { danhSachThanhVien: thanhVien.danhSach }),
  };
}

module.exports = { ghiLenh };
