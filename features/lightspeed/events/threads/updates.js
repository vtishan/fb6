const { docMa, thamSo } = require("../../protocol/payload");
const { taoSuKien, taoLog } = require("../../../../shared/delta");
const { duLieuBietDanh, duLieuQuyenQuanTri } = require("../../../../shared/events/thread");
const {
  soGoiCho, docNhom, thongTinNhom, themThanhVien, napThanhVien, doiLoaiNhom, doiThanhVien,
} = require("./state");

const lenhHopThu = new Set([
  "addParticipantIdToGroupThread", "removeParticipantFromThread",
  "deleteThread", "deleteThenInsertThread", "updateOrInsertThread", "verifyThreadExists", "verifyThreadExistsV2",
  "updateReadReceipt", "updateParticipantLastMessageSendTimestamp", "updateTypingIndicator",
  "updateThreadParticipantAdminStatus", "updateThreadApprovalMode", "setNeedsAdminApprovalForNewParticipant",
  "updateThreadParticipantNickname", "updateThreadParticipantNicknameV2",
  "updateThreadTheme", "upsertTheme", "updateThreadOngoingCallState", "addPollForThread",
]);
const nguon = {
  isE2EE: true, encrypted: false, commandEligible: false, source: "lightspeed_state_transition",
};

function docAdminStatus(thuTuc, info, isE2EE, daRoi) {
  const id = docMa(thuTuc, 1);
  const laQuanTri = thamSo(thuTuc, 2);
  if (!id || typeof laQuanTri !== "boolean" || daRoi?.has(id)) return;
  const action = laQuanTri ? "add_admin" : "remove_admin";
  if (isE2EE) {
    const targetUserId = [id];
    const data = { targetUserId, action: laQuanTri ? "ADDED" : "REMOVED" };
    const kind = laQuanTri ? "admin_added" : "admin_removed";
    const chiTiet = duLieuQuyenQuanTri(id, action, targetUserId);
    return { ...taoLog(info, kind, "groupAdminChanged", data, "log:thread-admins", chiTiet), ...nguon };
  }
  return taoSuKien(info, "log:thread-admins", duLieuQuyenQuanTri(id, action));
}

function docApprovalMode(thuTuc, info, isE2EE) {
  const batPheDuyet = thamSo(thuTuc, 1);
  if (typeof batPheDuyet !== "boolean") return;
  const type = "log:thread-approval-mode";
  const data = { APPROVAL_MODE: batPheDuyet ? "1" : "0" };
  if (!isE2EE) return taoSuKien(info, type, data);
  return { ...taoLog(info, "join_approval_setting_changed", thuTuc[1], data, type), ...nguon };
}

function doiCuocGoi(hopThu, threadID, thuTuc, realtime, ketQua) {
  const nhom = docNhom(hopThu, threadID);
  const trangThai = String(thamSo(thuTuc, 1));
  if (trangThai === "0") {
    const cuocGoi = nhom.cuocGoi;
    nhom.cuocGoi = undefined;
    if (realtime && cuocGoi) {
      ketQua.push(taoSuKien(thongTinNhom(threadID, nhom, true), "log:thread-call", {
        event: "group_call_ended",
        caller_id: cuocGoi.callerID,
        video: cuocGoi.video,
        call_duration: null,
      }));
    }
  } else if (trangThai === "1" || trangThai === "2") {
    nhom.cuocGoi = {
      video: trangThai === "2" ? "1" : "0",
      callerID: null,
      thuTuGoi: hopThu.thuTuGoi,
    };
  }
}

function suaHopThu(lenh, hopThu, { realtime, ketQua, daRoi, kho, group, danhSachThanhVien }) {
  const thuTuGoi = ++hopThu.thuTuGoi;
  for (const [khoa, [goi]] of hopThu.capNhat) {
    if (thuTuGoi - goi <= soGoiCho) break;
    hopThu.capNhat.delete(khoa);
  }
  if (!realtime && lenh.length) napThanhVien(lenh, hopThu, danhSachThanhVien);

  for (const thuTuc of lenh) {
    const ten = thuTuc[1];
    if (ten === "addPollForThread") {
      const id = docMa(thuTuc, 0);
      const threadID = docMa(thuTuc, 1);
      if (id && threadID) hopThu.nhomTheoPhieu.set(id, threadID);
      continue;
    }
    if (ten === "upsertTheme") {
      const id = docMa(thuTuc, 0);
      if (id) (hopThu.nhanChuDe ??= new Map()).set(id, thamSo(thuTuc, 4) ?? null);
      continue;
    }
    const banGhiThread = ten === "deleteThenInsertThread" || ten === "updateOrInsertThread";
    const threadID = docMa(thuTuc, banGhiThread ? 7 : ten === "updateReadReceipt" ? 1 : 0);
    if (!threadID) continue;
    const isE2EE = group === "95" || kho?.doc("thread", threadID).isE2EE === true;
    switch (ten) {
      case "deleteThread":
        hopThu.nhom.delete(threadID);
        hopThu.capNhat.delete(threadID);
        break;
      case "deleteThenInsertThread":
      case "updateOrInsertThread":
      case "verifyThreadExists":
      case "verifyThreadExistsV2":
        doiLoaiNhom(hopThu, threadID, thamSo(thuTuc, banGhiThread ? 9 : 1));
        break;
      case "addParticipantIdToGroupThread":
      case "removeParticipantFromThread":
        doiThanhVien(hopThu, threadID, thuTuc);
        break;
      case "updateReadReceipt":
      case "updateParticipantLastMessageSendTimestamp":
      case "updateTypingIndicator":
        if (hopThu.nhom.get(threadID) !== false) {
          const id = docMa(thuTuc, ten === "updateReadReceipt" ? 2 : 1);
          themThanhVien(docNhom(hopThu, threadID), id);
        }
        break;
      case "updateThreadParticipantAdminStatus":
      case "setNeedsAdminApprovalForNewParticipant":
      case "updateThreadApprovalMode": {
        if (!realtime) break;
        const info = thongTinNhom(threadID, hopThu.nhom.get(threadID), true);
        const event = ten === "updateThreadParticipantAdminStatus"
          ? docAdminStatus(thuTuc, info, isE2EE, daRoi?.get(threadID))
          : docApprovalMode(thuTuc, info, isE2EE);
        if (event) ketQua.push(event);
        break;
      }
      case "updateThreadParticipantNickname":
      case "updateThreadParticipantNicknameV2": {
        const id = docMa(thuTuc, 1);
        if (!id) break;
        const nhom = hopThu.nhom.get(threadID) ?? docNhom(hopThu, threadID);
        if (nhom !== false) themThanhVien(nhom, id);
        if (realtime && !isE2EE) {
          const data = duLieuBietDanh(id, thamSo(thuTuc, 2) ?? "");
          ketQua.push(taoSuKien(thongTinNhom(threadID, nhom), "log:user-nickname", data));
        }
        break;
      }
      case "updateThreadTheme": {
        if (!realtime) break;
        const mau = thamSo(thuTuc, 2);
        // Chủ đề và tin CTA có thể đến ở hai giao dịch kế tiếp.
        hopThu.capNhat.delete(threadID);
        hopThu.capNhat.set(threadID, [thuTuGoi, {
          id: docMa(thuTuc, 1),
          mau: mau == null ? null : String(mau),
        }]);
        break;
      }
      case "updateThreadOngoingCallState":
        doiCuocGoi(hopThu, threadID, thuTuc, realtime, ketQua);
        break;
    }
  }
}

module.exports = { lenhHopThu, suaHopThu };
