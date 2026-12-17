const { taoThongTin } = require("../../../../shared/delta");
const { duLieuBietDanh } = require("../../../../shared/events/thread");
const { docMa, thamSo } = require("../../protocol/payload");
const { danhDauDaDoc, ghiDaNhan } = require("./watermarks");

const ghiCaiDat = new Set([
  "updateThreadParticipantNicknameV2",
  "updateThreadJoinRequestApprovalSetting",
  "deleteThenInsertAdminApprovalRequest",
  "removeFromAdminApprovalQueue",
  "markThreadRead",
  "markThreadReadV2",
  "receiveMarkThreadReadNative",
  "markThreadUnread",
  "updateReadReceipt",
]);

function doiBietDanh(tx, row, info, xuat) {
  const participantId = docMa(row, 1);
  const value = thamSo(row, 2);
  if (!xuat || !participantId || (value !== null && typeof value !== "string")) return;
  const nickname = value ?? "";
  const member = tx.doc("member", info.threadID, participantId);
  if (member.present && (member.nickname ?? "") !== nickname) {
    xuat(info, "nickname_changed", "xmatThreadNickname", { participantId, nickname },
      "log:user-nickname", duLieuBietDanh(participantId, nickname));
  }
}

function doiCheDoPheDuyet(tx, row, info, xuat) {
  const value = thamSo(row, 1);
  const mode = typeof value === "boolean"
    ? String(Number(value))
    : docMa(row, 1) ?? (String(value) === "0" ? "0" : null);
  if (mode === null) return;
  const previous = tx.doc("thread", info.threadID).joinRequestApprovalMode;
  tx.ghi("thread", info.threadID, { joinRequestApprovalMode: mode });
  if (xuat && previous !== mode) {
    xuat(info, "join_approval_setting_changed", row[1], { APPROVAL_MODE: mode }, "log:thread-approval-mode");
  }
}

function doiYeuCauPheDuyet(tx, row, info, xuat) {
  const participantID = docMa(row, 1);
  const adding = row[1] === "deleteThenInsertAdminApprovalRequest";
  if (!participantID || (adding && !(Number(thamSo(row, 3)) >= 80))) return;
  const previous = tx.doc("member-approval", info.threadID, participantID).pending;
  tx.ghi("member-approval", info.threadID, { pending: adding }, participantID);
  if (xuat && (adding ? previous !== true : previous === true)) {
    const kind = adding ? "membership_approval_requested" : "membership_approval_request_removed";
    xuat(info, kind, row[1], {
      message_type: "group_admin_model_id",
      requestor_id: participantID,
      subscribeSource: adding ? thamSo(row, 2) : undefined,
    }, "log:generic-admin-text");
  }
}

function doiCaiDatThread(tx, row, info, phatSuKien) {
  switch (row[1]) {
    case "updateThreadParticipantNicknameV2":
      return doiBietDanh(tx, row, info, phatSuKien?.xuat);
    case "updateThreadJoinRequestApprovalSetting":
      return doiCheDoPheDuyet(tx, row, info, phatSuKien?.xuat);
    case "deleteThenInsertAdminApprovalRequest":
    case "removeFromAdminApprovalQueue":
      return doiYeuCauPheDuyet(tx, row, info, phatSuKien?.xuat);
    case "updateReadReceipt":
      return ghiDaNhan(tx, row, info, phatSuKien?.phat);
    default:
      return danhDauDaDoc(tx, row, info, phatSuKien?.phat);
  }
}

function soSanhThread(tx, threads, { phat, xuat }) {
  for (const [id, before] of threads) {
    if (before.deleted || before.isE2EE !== true || !(before.authority >= 80)) continue;
    const after = tx.doc("thread", id);
    const info = taoThongTin(id, after.isGroup ?? before.isGroup);
    if (after.deleted) {
      phat(info, "thread_deleted", "thread_delete");
      continue;
    }
    if (before.description !== undefined && after.description !== before.description) {
      xuat(info, "thread_description_changed", "threadDescription", { description: after.description });
    }
    const doiCheDo = before.invitesEnabled !== undefined && before.invitesEnabled !== after.invitesEnabled;
    const doiLienKet = before.joinableLink !== undefined && before.joinableLink !== after.joinableLink;
    if (doiCheDo || doiLienKet) {
      xuat(info, "thread_invites_changed", "threadInviteLink", {
        enabled: after.invitesEnabled ?? null,
        link: after.joinableLink ?? null,
      });
    }
    if (
      before.folder && after.folder && before.folder !== after.folder &&
      !["E2EE_CUTOVER", "SECURE_INBOX"].includes(after.folder)
    ) {
      phat(info, "thread_location_changed", "change_thread_folder", { folder: after.folder });
    }
    if (
      typeof before.isPinned === "boolean" &&
      typeof after.isPinned === "boolean" &&
      before.isPinned !== after.isPinned
    ) {
      phat(info, "pinned_thread_changed", "pin_thread", { isPinned: after.isPinned });
    }
  }
}

module.exports = { ghiCaiDat, doiCaiDatThread, soSanhThread };
