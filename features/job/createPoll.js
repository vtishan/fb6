const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docDichE2EE, docID, docIDSo, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { docLenhPhanHoi, kiemTraPhanHoi } = require("../models/lightspeed");
const { docMa, thamSo, lenhTin } = require("../lightspeed/protocol/payload");

const phieuDangTao = new WeakMap();

function docVanBan(text, ten, doDai) {
  const giaTri = typeof text === "string" ? text.trim() : "";
  if (!giaTri || giaTri.length > doDai) {
    throw new TypeError(`${ten} phải có từ 1 đến ${doDai} ký tự.`);
  }
  return giaTri;
}

function docLuaChon(lenh, phieu) {
  for (const dong of lenh) {
    if ((dong[1] !== "addPollOption" && dong[1] !== "addPollOptionV2") || docMa(dong, 1) !== phieu.pollID) continue;
    const optionID = docMa(dong, 0), text = thamSo(dong, 2);
    if (optionID && typeof text === "string") phieu.luaChon.set(text, { optionID, text });
  }
}

function docPoll(lenh, threadID, question, choices, userID, laPhanHoi, daNhan) {
  for (const dong of lenh) {
    if (dong[1] !== "addPollForThread" || docMa(dong, 1) !== threadID) continue;
    const loai = thamSo(dong, 4);
    if (loai != null && String(loai) !== "1") continue;
    const pollID = docMa(dong, 0), messageID = docMa(dong, 2);
    if (!pollID || daNhan.has(pollID)) continue;
    const phieu = { pollID, messageID, luaChon: new Map() };
    docLuaChon(lenh, phieu);
    if (!laPhanHoi) {
      if (!userID || !messageID || !choices.every((text) => phieu.luaChon.has(text))) continue;
      const tin = lenh.find((dongTin) => lenhTin.has(dongTin[1]) && docMa(dongTin, 3) === threadID &&
        docMa(dongTin, 8) === messageID && docMa(dongTin, 10) === userID);
      if (!tin) continue;
      const cta = lenh.find((dongCTA) => dongCTA[1] === "applyAdminMessageCTAV2" &&
        docMa(dongCTA, 0) === threadID && docMa(dongCTA, 2) === messageID && thamSo(dongCTA, 12) === question);
      const xma = lenh.find((tep) => tep[1] === "insertXmaAttachment" && docMa(tep, 25) === threadID &&
        docMa(tep, 30) === messageID && (thamSo(tep, 70) === question || thamSo(tep, 58) === question));
      if (!cta && !xma && thamSo(tin, 0) !== question) continue;
    }
    return phieu;
  }
}

module.exports = (context) => taoJob(context, "createPoll", 3, async (job, dich, cauHoi, dapAn) => {
  const { adapter, phien, options } = job;
  const threadID = docID(dich, "threadID");
  const question = docVanBan(cauHoi, "Câu hỏi", 200);
  if (!Array.isArray(dapAn) || dapAn.length < 2 || dapAn.length > 10) {
    throw new TypeError("Bình chọn cần từ 2 đến 10 lựa chọn.");
  }
  const choices = Array.from(dapAn, (text) => docVanBan(text, "Lựa chọn", 140));
  if (new Set(choices.map((text) => text.toUpperCase())).size !== choices.length) {
    throw new TypeError("Các lựa chọn bình chọn phải khác nhau.");
  }
  const { isE2EE } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "createPoll")) {
    return goiJobAdapter(adapter, "createPoll", [threadID, question, choices], { ...options, isE2EE, isGroup: true });
  }
  const payload = {
    question_text: question,
    thread_key: JSON.rawJSON(docIDSo(threadID, "threadID")),
    options: choices,
    sync_group: docSyncGroup(options),
  };
  const ketNoi = adapter ?? phien?.lightspeed;
  if (!ketNoi) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");
  let dangTao = phieuDangTao.get(ketNoi);
  if (!dangTao) phieuDangTao.set(ketNoi, (dangTao = { soTacVu: 0, daNhan: new Set() }));
  dangTao.soTacVu++;
  let phieu;
  try {
    return await guiJobLightspeed(job, "163", "poll_creation", payload, (goi, laPhanHoi) => {
      if (laPhanHoi) kiemTraPhanHoi(goi);
      const lenh = [...docLenhPhanHoi(goi)];
      if (phieu) {
        docLuaChon(lenh, phieu);
      } else {
        phieu = docPoll(lenh, threadID, question, choices, phien?.userID, laPhanHoi, dangTao.daNhan);
        if (phieu) dangTao.daNhan.add(phieu.pollID);
      }
      if (!phieu || !choices.every((text) => phieu.luaChon.has(text))) return;
      return {
        success: true, threadID, question, pollID: phieu.pollID, messageID: phieu.messageID,
        options: choices.map((text) => phieu.luaChon.get(text)),
      };
    });
  } finally {
    if (--dangTao.soTacVu === 0) phieuDangTao.delete(ketNoi);
  }
});
