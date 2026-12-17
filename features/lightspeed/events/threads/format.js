const { docMa, thamSo } = require("../../protocol/payload");
const { taoThongTin, taoSuKien, taoLog } = require("../../../../shared/delta");
const { docOTID } = require("../../../../shared/ids");
const { docMaTinTheoOTID } = require("../../../../shared/message-otid");
const { taoGhimTin } = require("../../../../shared/events/pins");
const { duLieuBieuTuong } = require("../../../../shared/events/thread");
const { thongTinNhom } = require("./state");

const lenhSuKien = new Set([
  "updateThreadCustomEmoji", "setPinnedMessage", "setOrUnsetPinnedMessage", "addPollVote", "addPollVoteV2",
]);

function phatTinRieng(thuTuc, hopThu, chiMuc, ketQua, kho) {
  const ten = thuTuc[1];
  if (ten === "setOrUnsetPinnedMessage") {
    const threadID = docMa(thuTuc, 3);
    const otid = docOTID(thamSo(thuTuc, 0));
    const action = thamSo(thuTuc, 2);
    if (!threadID || !otid || !/^-?\d+$/.test(String(action ?? ""))) return;
    const ghim = ["1", "2"].includes(String(action));
    const timestamp = ghim ? docMa(thuTuc, 1) : null;
    const isGroup = kho?.doc("thread", threadID).isGroup ?? hopThu.nhom.get(threadID)?.isGroup;
    const thongTin = taoThongTin(threadID, isGroup, null, null, timestamp);
    const data = {
      pinned_message_otid: otid,
      ...(timestamp && { created_timestamp_ms: timestamp }),
      pinned_message_id: docMaTinTheoOTID(kho, threadID, otid),
    };
    ketQua.push({
      ...taoGhimTin(thongTin, ten, ghim ? "PINNED" : "UNPINNED", data),
      isE2EE: true,
      encrypted: false,
      commandEligible: false,
      source: "lightspeed",
    });
    return;
  }
  const binhChon = ten === "addPollVote" || ten === "addPollVoteV2";
  const phieuID = binhChon ? docMa(thuTuc, 1) : null;
  const threadID = binhChon
    ? (ten === "addPollVoteV2" ? docMa(thuTuc, 5) : null) ?? hopThu.nhomTheoPhieu.get(phieuID)
    : docMa(thuTuc, 0);
  if (!threadID) return;
  const thongTin = thongTinNhom(threadID, hopThu.nhom.get(threadID), binhChon);
  if (binhChon) {
    thongTin.senderID = docMa(thuTuc, 2);
    thongTin.timestamp = docMa(thuTuc, 3);
    ketQua.push(taoSuKien(thongTin, "log:generic-admin-text", {
      message_type: "question_vote",
      question_id: phieuID,
      option_id: docMa(thuTuc, 0),
    }));
  } else if (ten === "setPinnedMessage") {
    const ghim = String(thamSo(thuTuc, 3));
    if (ghim !== "0" && ghim !== "1") return;
    thongTin.timestamp = docMa(thuTuc, 2);
    const target = docMa(thuTuc, 1);
    if (!target) return;
    const { isE2EE } = kho?.doc("thread", threadID) ?? {};
    const data = {
      pinned_message_id: target,
      ...(ghim === "1" && thongTin.timestamp && { created_timestamp_ms: thongTin.timestamp }),
    };
    ketQua.push({
      ...taoGhimTin(thongTin, ten, ghim === "1" ? "PINNED" : "UNPINNED", data),
      isE2EE: isE2EE === true,
      encrypted: false,
      commandEligible: false,
      source: "lightspeed",
    });
  } else if (!chiMuc?.has("updateThreadTheme:" + threadID)) {
    const icon = thamSo(thuTuc, 1) ?? null;
    if (kho?.doc("thread", threadID).isE2EE) {
      ketQua.push({
        ...taoLog(thongTin, "quick_reaction_changed", "quickReactionChanged",
          { emojiName: icon }, "log:thread-icon", duLieuBieuTuong(icon ?? "")),
        isE2EE: true,
        encrypted: false,
        commandEligible: false,
        source: "lightspeed_state_transition",
      });
    } else {
      ketQua.push(taoSuKien(thongTin, "log:thread-icon", duLieuBieuTuong(icon)));
    }
  }
}

module.exports = { lenhSuKien, phatTinRieng };
