function docMaTinTheoOTID(kho, threadID, otid) {
  return kho?.doc("message-otid", threadID, otid).messageID;
}

function ghiMaTinTheoOTID(tx, threadID, otid, messageID) {
  const cu = docMaTinTheoOTID(tx, threadID, otid);
  // null là xung đột đã ghi. Chỉ undefined là chưa có ánh xạ.
  const moi = cu === undefined || cu === messageID ? messageID : null;
  tx.ghi("message-otid", threadID, { messageID: moi }, otid);
}

module.exports = { docMaTinTheoOTID, ghiMaTinTheoOTID };
