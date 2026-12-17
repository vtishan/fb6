const { coLoi, docGiaoDich, docMa, thamSo, lenhTin } = require("../protocol/payload");

const lenhXacNhan = "mailboxTaskCompletionApiOnTaskCompletion";

function* docLenhPhanHoi(goi) {
  for (const { dau, lenh, cuoi } of docGiaoDich(goi).batches) {
    if (dau) yield dau.item;
    yield* lenh;
    if (cuoi) yield cuoi;
  }
}

function* docLenhDaHoanTat(batches) {
  for (const { lenh, dau, complete } of batches) {
    if (complete === false || (dau && !complete)) continue;
    yield* lenh;
  }
}

function kiemTraPhanHoi(goi, taskID) {
  const { payload } = docGiaoDich(goi);
  const cacKetQua = Array.isArray(payload?.payloads) ? payload.payloads : [];
  const loi = [goi, payload, ...cacKetQua].find((ketQua) =>
    ketQua && (ketQua.error || coLoi(ketQua) || ketQua.success === false),
  );
  if (loi) {
    const thongBao = loi.error_message || loi.errorSummary || loi.errorDescription ||
      loi.error?.message || loi.error || loi.error_code || "Messenger từ chối tác vụ Lightspeed.";
    throw new Error(thongBao);
  }
  for (const lenh of docLenhPhanHoi(goi)) {
    switch (lenh[1]) {
      case "handleFailedTask":
        throw new Error(thamSo(lenh, 2) || "Messenger báo tác vụ Lightspeed thất bại.");
      case "issueNewError":
        throw new Error(thamSo(lenh, 3) || thamSo(lenh, 2) || "Messenger báo lỗi Lightspeed.");
      case lenhXacNhan: {
        const khopTacVu = taskID == null || docMa(lenh, 0) === String(taskID);
        if (khopTacVu && [false, 0, "0"].includes(thamSo(lenh, 1))) {
          throw new Error("Messenger từ chối tác vụ Lightspeed.");
        }
        break;
      }
    }
  }
}

function coXacNhanTacVu(goi, taskID) {
  for (const lenh of docLenhDaHoanTat(docGiaoDich(goi).batches)) {
    if (lenh[1] === lenhXacNhan && docMa(lenh, 0) === String(taskID)) {
      if ([true, 1, "1"].includes(thamSo(lenh, 1))) return true;
    }
  }
  return false;
}

function chiCoXacNhanTacVuKhac(goi, taskID) {
  let coXacNhan = false;
  for (const lenh of docLenhPhanHoi(goi)) {
    if (lenh[1] !== lenhXacNhan) continue;
    if (docMa(lenh, 0) === String(taskID)) return false;
    coXacNhan = true;
  }
  return coXacNhan;
}

function xacNhanTacVu(ketQua, khopLenh) {
  return (goi, laPhanHoi, taskID) => {
    if (!laPhanHoi) return;
    kiemTraPhanHoi(goi, taskID);
    if (taskID == null || coXacNhanTacVu(goi, taskID)) return ketQua;
    if (khopLenh) {
      for (const { lenh, dau, complete } of docGiaoDich(goi).batches) {
        if (complete === false || (dau && !complete)) continue;
        if (lenh.some(khopLenh)) return ketQua;
      }
    }
  };
}

function docPhanHoiGuiTin(goi, laPhanHoi, threadID, otid) {
  const { batches, coBuoc } = docGiaoDich(goi);
  for (const lenh of docLenhDaHoanTat(batches)) {
    const ten = lenh[1];
    if (ten === "markOptimisticMessageFailed" && docMa(lenh, 0) === otid) {
      throw new Error(thamSo(lenh, 1) || "Messenger từ chối gửi tin nhắn Lightspeed.");
    }
    const thayTinCho = ten === "replaceOptimsiticMessage" || ten === "replaceOptimisticMessage";
    let messageID;
    if (thayTinCho && docMa(lenh, 0) === otid) {
      messageID = docMa(lenh, 1);
    } else if (lenhTin.has(ten) && docMa(lenh, 3) === threadID && docMa(lenh, 9) === otid) {
      messageID = docMa(lenh, 8);
    }
    if (messageID && messageID !== otid) return { messageID, threadID };
  }
  if (laPhanHoi && goi.payload != null && !coBuoc) return { messageID: otid, threadID, pending: true };
}

module.exports = {
  docLenhPhanHoi, kiemTraPhanHoi, coXacNhanTacVu, chiCoXacNhanTacVuKhac,
  xacNhanTacVu, docPhanHoiGuiTin,
};
