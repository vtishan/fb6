const { mauJidMessenger } = require("../../e2ee/protocol/wap/stanza");

const idUser = /^[1-9]\d{0,19}$/;
const idGroup = /^[1-9]\d{0,19}(?:-\d{9})?$/;

function jidDichE2EE(threadID, isGroup) {
  threadID = String(threadID ?? "");
  if (!(isGroup ? idGroup : idUser).test(threadID)) {
    throw new TypeError("Cần threadID E2EE hợp lệ.");
  }
  return `${threadID}@${isGroup ? "g.us" : "msgr"}`;
}

function jidKhoaTinE2EE({ thietBi }, { threadID, isGroup, messageID, senderID, senderJID }, reaction = false) {
  const dich = jidDichE2EE(threadID, isGroup);
  const match = mauJidMessenger.exec(senderJID ?? "");
  const author = senderID == null ? match?.[1] : String(senderID);
  if (!idUser.test(author ?? "")) throw new TypeError("Cần senderID của tin nhắn E2EE.");
  if (match && match[1] !== author) throw new TypeError("senderJID không khớp senderID.");
  const fromMe = author === String(thietBi.userId);
  const tacGia = jidDichE2EE(author, false);
  if (!isGroup && !fromMe && author !== String(threadID)) throw new TypeError("senderID không thuộc đoạn chat E2EE.");
  const remoteJid = reaction || isGroup ? dich : tacGia;
  return { id: messageID, remoteJid, fromMe, ...(isGroup && (reaction || !fromMe) && { participant: tacGia }) };
}

module.exports = { idUser, jidDichE2EE, jidKhoaTinE2EE };
