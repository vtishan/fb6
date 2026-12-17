const { docMa, thamSo } = require("../../protocol/payload");
const { taoSuKien } = require("../../../../shared/delta");
const { duLieuAnhNhom, duLieuChuDe } = require("../../../../shared/events/thread");

const loaiSuKienE2EE = {
  "log:thread-color": "theme_changed",
  "log:thread-name": "thread_name_changed",
  "log:thread-image": "group_image_changed",
  "log:subscribe": "participant_added",
  "log:unsubscribe": "participant_removed",
};

function phatQuanTri(ketQua, tin, body, chiMuc, hopThu, tep, loaiTin, isE2EE) {
  const { threadID, messageID } = tin;
  const tao = (loai, data) => {
    const kind = loaiSuKienE2EE[loai];
    const event = taoSuKien(tin, loai, data, body);
    if (isE2EE && kind) {
      ketQua.push({
        ...event,
        kind,
        source: "lightspeed_admin_message",
        isE2EE: true,
        encrypted: false,
        commandEligible: false,
      });
    } else {
      ketQua.push(event);
    }
  };
  const docDong = (ten) => chiMuc?.get(ten + ":" + threadID);
  const cta = chiMuc?.get("applyAdminMessageCTAV2:" + threadID + ":" + messageID)?.[0];
  const loai = thamSo(cta, 4) || loaiTin;
  if (loai === "admin_msg_change_theme") {
    const chuDe = hopThu.capNhat.get(threadID)?.[1];
    hopThu.capNhat.delete(threadID);
    return tao("log:thread-color", duLieuChuDe(
      hopThu.nhanChuDe?.get(chuDe?.id) ?? null,
      chuDe?.mau ?? null,
      chuDe?.id ?? null,
      null,
    ));
  }
  const doiTen = docDong("syncUpdateThreadName")?.[0];
  if (doiTen) return tao("log:thread-name", { name: thamSo(doiTen, 0) ?? "" });
  const doiAnh = docDong("setThreadImageURL")?.[0];
  if (doiAnh) return tao("log:thread-image", duLieuAnhNhom(thamSo(doiAnh, 1) ?? thamSo(doiAnh, 2) ?? null));
  const daThem = docDong("addParticipantIdToGroupThread");
  if (daThem) return tao("log:subscribe", {
    addedParticipants: daThem.map((thuTuc) => {
      const userFbId = docMa(thuTuc, 1);
      const fullName = thamSo(chiMuc.get("verifyContactRowExists:" + userFbId)?.at(-1), 3) ?? null;
      return { userFbId, fullName };
    }),
  });
  const daXoa = docDong("removeParticipantFromThread");
  if (daXoa) {
    for (const thuTuc of daXoa) tao("log:unsubscribe", { leftParticipantFbId: docMa(thuTuc, 1) });
    return;
  }
  const phieu = chiMuc?.get("addPollForThread:" + messageID)?.[0];
  if (phieu) {
    const id = docMa(phieu, 0);
    const text = thamSo(cta, 12) ?? tep[0]?.title ?? "";
    const options = (chiMuc.get("addPollOption:" + id) ?? []).map((thuTuc) => ({
      id: docMa(thuTuc, 0),
      text: thamSo(thuTuc, 2) ?? "",
    }));
    return tao("log:generic-admin-text", {
      message_type: "question_creation",
      question_id: id,
      question_json: JSON.stringify({ id, text, options }),
    });
  }
  tao("log:generic-admin-text", { message_type: loai && loai !== "fallback" ? loai : "admin_text" });
}

module.exports = { phatQuanTri };
