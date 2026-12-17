const { docMa, thamSo } = require("../../protocol/payload");
const { docOTID } = require("../../../../shared/ids");
const { ghiMaTinTheoOTID } = require("../../../../shared/message-otid");

function ghiMaTin(tx, lenh) {
  // LSUpsertMessage: authority, thread, message ID, OTID ở đối số 2, 3, 8, 9.
  const threadID = docMa(lenh, 3);
  const messageID = docMa(lenh, 8);
  const otid = docOTID(docMa(lenh, 9));
  if (!threadID || !messageID || !otid || messageID === otid) return;
  if (!(Number(thamSo(lenh, 2)) >= 80)) return;
  ghiMaTinTheoOTID(tx, threadID, otid, messageID);
}

module.exports = { ghiMaTin };
