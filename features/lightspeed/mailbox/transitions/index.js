const { taoThongTin, taoLog } = require("../../../../shared/delta");
const { docMa } = require("../../protocol/payload");
const { loaiGhim, ghiGhim } = require("./pins");
const { viTriTep, ghiTepDaBiet, doiTep, doiTongHopCamXuc } = require("./message-updates");
const { ghiCaiDat, doiCaiDatThread, soSanhThread } = require("./thread-updates");

const thuocTinhChung = {
  isE2EE: true,
  encrypted: false,
  source: "lightspeed_state_transition",
  commandEligible: false,
};
const { source, ...thuocTinhLog } = thuocTinhChung;
const lenhTheoDoiThread = new Set([
  "deleteThread", "moveThreadToArchivedFolder", "moveThreadToInboxAndUpdateParent",
]);

function docThreadID(lenh, cotThread) {
  const ten = lenh[1];
  if (Object.hasOwn(cotThread, ten)) return docMa(lenh, 7);
  if (ten === "syncUpdateThreadName" || ten === "updateReadReceipt" || ten === "markThreadRead") {
    return docMa(lenh, 1);
  }
  return docMa(lenh, 0);
}

function taoChuyenTrangThai(tx, lenh, cotThread, realtime, group) {
  const outputs = [];
  const pins = new Set();
  const threads = new Map();
  const resetPins = new Set();

  function docThread(threadID) {
    if (!threads.has(threadID)) threads.set(threadID, { ...tx.doc("thread", threadID) });
    const thread = threads.get(threadID);
    if (!realtime || thread.deleted || (thread.isE2EE !== true && group !== "95")) return;
    if (thread.isE2EE === true || thread.authority >= 80) return thread;
  }

  const xuat = (thongTin, kind, rawType, data, loai, chiTiet) => {
    outputs.push({ ...taoLog(thongTin, kind, rawType, data, loai, chiTiet), ...thuocTinhLog, source });
  };
  const phat = (thongTin, kind, type, data) => {
    outputs.push({ ...thongTin, ...thuocTinhChung, type, kind, ...data });
  };
  const phatSuKien = { xuat, phat };

  if (realtime) {
    for (const row of lenh) {
      const ten = row[1];
      if (ten === "clearPinnedMessages") resetPins.add(docMa(row, 0));
      if (!Object.hasOwn(cotThread, ten) && !lenhTheoDoiThread.has(ten)) continue;
      const threadID = docThreadID(row, cotThread);
      if (threadID) docThread(threadID);
    }
  }

  function docLenh(row) {
    const ten = row[1];
    if (Object.hasOwn(viTriTep, ten)) {
      ghiTepDaBiet(tx, row);
      return;
    }
    if (loaiGhim.has(ten)) {
      ghiGhim(tx, row, realtime, resetPins, pins);
      return;
    }
    if (!ghiCaiDat.has(ten) && ten !== "updateOrInsertReactionV2" && ten !== "updateExtraAttachmentColumns") {
      return;
    }
    const threadID = docThreadID(row, cotThread);
    if (!threadID) return;
    const old = docThread(threadID);
    const info = taoThongTin(threadID, old?.isGroup);
    if (ten === "updateOrInsertReactionV2") {
      doiTongHopCamXuc(tx, row, info, old && xuat);
    } else if (ten === "updateExtraAttachmentColumns") {
      doiTep(tx, row, info, old && xuat);
    } else {
      doiCaiDatThread(tx, row, info, old && phatSuKien);
    }
  }

  function xong() {
    if (realtime) soSanhThread(tx, threads, phatSuKien);
    return outputs;
  }

  return { docLenh, xong, pins };
}

module.exports = { taoChuyenTrangThai };
