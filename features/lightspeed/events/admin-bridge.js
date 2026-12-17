const { docMa, thamSo } = require("../protocol/payload");
const { docPayloadSuKien } = require("../../e2ee/protocol/protobuf/events/decode");
const { docAdmin } = require("../../e2ee/messages/events/admin");

const lenhChuyenTiepQuanTri = "insertAdminMessageInClientMessages";

function docChuyenTiepQuanTri(thuTuc, hopThu, kho) {
  const threadID = docMa(thuTuc, 0);
  const messageID = docMa(thuTuc, 5);
  const protobuf = thamSo(thuTuc, 6);
  if (!threadID || !messageID || typeof protobuf !== "string" || !protobuf) return;
  const info = docPayloadSuKien(Buffer.from(protobuf, "base64"));
  if (!info.admin) return;
  const isGroup = kho?.doc("thread", threadID).isGroup ?? hopThu.nhom.get(threadID)?.isGroup;
  const thongTin = {
    threadID,
    isGroup,
    senderID: docMa(thuTuc, 1),
    messageID,
    timestamp: docMa(thuTuc, 3),
    participantIDs: [],
  };
  return { ...docAdmin(thongTin, info.admin, info.data), encrypted: false, source: "lightspeed_admin_bridge" };
}

module.exports = { lenhChuyenTiepQuanTri, docChuyenTiepQuanTri };
