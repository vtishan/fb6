const { docMa, thamSo } = require("../../protocol/payload");
const { soDuong } = require("../../../../shared/data");
const { taoTin, ganDeCap, ganTraLoi, taoThuHoi, taoSuKien } = require("../../../../shared/delta");
const { docNhom, themThanhVien, soGoiCho, thongTinNhom } = require("../threads/state");
const { phatQuanTri } = require("./admin");
const { docTep } = require("./attachments");

function docDeCap(body, thuTuc) {
  const viTri = thamSo(thuTuc, 19);
  const doDai = thamSo(thuTuc, 20);
  const cacMa = thamSo(thuTuc, 21);
  const mentions = {};
  if (viTri == null || doDai == null || cacMa == null) return mentions;
  const batDau = String(viTri).split(",");
  const kichThuoc = String(doDai).split(",");
  const ma = String(cacMa).split(",");
  for (let i = 0; i < ma.length; i++) {
    if (!/^[1-9]\d*$/.test(ma[i]) || !/^\d+$/.test(batDau[i] ?? "")) continue;
    ganDeCap(mentions, body, ma[i], Number(batDau[i]), soDuong(kichThuoc[i]));
  }
  return mentions;
}

function phatTin(thuTuc, hopThu, { realtime, chiMuc, ketQua, kho, group }) {
  const ten = thuTuc[1];
  const threadID = docMa(thuTuc, 3);
  const messageID = docMa(thuTuc, 8);
  if (!threadID || !messageID) return;

  const senderID = docMa(thuTuc, 10);
  const thuHoi = thamSo(thuTuc, 17) === true;
  const quanTri = thamSo(thuTuc, 12) === true;
  const capNhatTin = ten === "upsertMessage" && chiMuc?.has("deleteMessage:" + messageID);
  let nhom = hopThu.nhom.get(threadID);
  if (nhom !== false && nhom?.isGroup == null) {
    if (messageID.startsWith("mid.$c")) {
      nhom = false;
      hopThu.nhom.set(threadID, nhom);
    } else if (messageID.startsWith("mid.$g")) {
      (nhom ??= docNhom(hopThu, threadID)).isGroup = true;
    }
  }
  if (nhom !== false && !capNhatTin && !thuHoi && !quanTri && senderID) {
    themThanhVien((nhom ??= docNhom(hopThu, threadID)), senderID);
  }
  if (!realtime || (thuHoi && ten !== "deleteThenInsertMessage") || (capNhatTin && !quanTri && !thuHoi)) return;

  const timestamp = docMa(thuTuc, 5);
  const thongTin = thongTinNhom(threadID, nhom, false, senderID, messageID, timestamp);
  if (thuHoi) {
    ketQua.push(taoThuHoi(thongTin, { timestamp: docMa(thuTuc, 18) ?? timestamp }));
    return;
  }

  const noiDung = thamSo(thuTuc, 0);
  const body = typeof noiDung === "string" ? noiDung : "";
  const attachments = chiMuc?.get(`tep:${threadID}:${messageID}`)?.map(docTep) ?? [];
  if (quanTri) {
    const isE2EE = group === "95" || kho?.doc("thread", threadID).isE2EE;
    phatQuanTri(ketQua, thongTin, body, chiMuc, hopThu, attachments, thamSo(thuTuc, 48), isE2EE);
    return;
  }
  const cuocGoi = nhom?.cuocGoi;
  if (cuocGoi && hopThu.thuTuGoi - cuocGoi.thuTuGoi <= soGoiCho) {
    const maCta = cuocGoi.video === "1" ? "xma_rtc_video" : "xma_rtc_audio";
    const cta = chiMuc?.get(`insertAttachmentCta:${threadID}:${messageID}`)
      ?.find((thuTuc) => thamSo(thuTuc, 7) === maCta);
    const idTep = docMa(cta, 1);
    const tep = idTep && attachments.find(({ ID }) => ID === idTep);
    if (tep) {
      cuocGoi.thuTuGoi = undefined;
      cuocGoi.callerID = senderID;
      ketQua.push(taoSuKien(thongTin, "log:thread-call", {
        event: "group_call_started",
        caller_id: senderID,
        video: cuocGoi.video,
        call_duration: "0",
      }, body || tep.title || ""));
      return;
    }
  }

  const tin = taoTin(thongTin, body, attachments, docDeCap(body, thuTuc));
  const replyToMessageId = docMa(thuTuc, 23);
  if (replyToMessageId) {
    const noiDungGoc = thamSo(thuTuc, 28);
    const bodyGoc = typeof noiDungGoc === "string" ? noiDungGoc : "";
    const tepGoc = docTep(thuTuc);
    ganTraLoi(tin, {
      senderID: docMa(thuTuc, 29),
      messageID: replyToMessageId,
      timestamp: docMa(thuTuc, ten === "deleteThenInsertMessage" ? 58 : 59),
    }, bodyGoc, tepGoc ? [tepGoc] : undefined);
  }
  ketQua.push(tin);
}

module.exports = { phatTin };
