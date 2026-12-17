const khoaTin = (threadID, messageID, senderID) => JSON.stringify([String(threadID), messageID, String(senderID)]);

function ghiTinE2EE({ e2eeThreads, e2eeMessages }, tin) {
  if (!tin?.isE2EE || tin.threadID == null) return;
  if (typeof tin.isGroup === "boolean") e2eeThreads.set(String(tin.threadID), tin.isGroup);
  if (!tin.messageID) return;
  const messageID = String(tin.messageID);
  const id = khoaTin(tin.threadID, messageID, tin.senderID);
  const cu = e2eeMessages.get(id);
  if (tin.type === "message_unsend") {
    if (cu && String(cu.threadID) === String(tin.threadID)) cu.message = undefined;
  } else if (tin.type === "message_edit") {
    const editTimestamp = Number(tin.editTimestamp);
    if (cu?.message && String(cu.threadID) === String(tin.threadID) && cu.senderID === tin.senderID &&
        Number.isSafeInteger(editTimestamp) && editTimestamp >= (cu.editTimestamp ?? 0)) {
      cu.editTimestamp = editTimestamp;
      Object.assign(cu.message, { body: tin.body, args: [...tin.args], mentions: { ...tin.mentions } });
    }
  } else if (tin.type === "message" || tin.type === "message_reply") {
    const { threadID, isGroup, senderID, senderJID } = tin;
    const message = saoTinE2EE(tin);
    e2eeMessages.set(id, { threadID, isGroup, messageID, senderID, senderJID, message });
    if (e2eeMessages.size > 2048) e2eeMessages.delete(e2eeMessages.keys().next().value);
  }
}

function saoTinE2EE(tin) {
  const banSao = {
    ...tin, isE2EE: true, args: [...tin.args],
    ...(tin.participantIDs && { participantIDs: [...tin.participantIDs] }),
    mentions: { ...tin.mentions }, attachments: tin.attachments.map((tep) => {
      const banSaoTep = { ...tep };
      if (tep.download) Object.defineProperty(banSaoTep, "download", { value: tep.download });
      return banSaoTep;
    }),
  };
  if (tin.senderJID) Object.defineProperty(banSao, "senderJID", { value: tin.senderJID });
  if (tin.messageReply) banSao.messageReply = saoTinE2EE(tin.messageReply);
  return banSao;
}

function lietKeTinE2EE({ e2eeMessages }, threadID) {
  return [...e2eeMessages.values()].filter((tin) => tin.message && String(tin.threadID) === threadID)
    .map(({ message }) => saoTinE2EE(message));
}

function timTinE2EE({ traCuuE2EE, e2eeMessages, userID }, messageID, threadID, senderID) {
  if (threadID != null && senderID != null) {
    const dungTin = e2eeMessages?.get(khoaTin(threadID, messageID, senderID));
    if (dungTin) return dungTin;
  }
  const daGui = traCuuE2EE?.kho.doc("tinDaGuiE2EE", messageID);
  const cu = e2eeMessages?.get(messageID);
  const ketQua = new Map();
  if (daGui) {
    const author = daGui.senderID ?? userID;
    ketQua.set(khoaTin(daGui.threadID, messageID, author), { ...daGui, senderID: author });
  }
  if (cu) ketQua.set(khoaTin(cu.threadID, messageID, cu.senderID), cu);
  for (const tin of e2eeMessages?.values() ?? []) {
    if (tin.messageID === messageID) ketQua.set(khoaTin(tin.threadID, messageID, tin.senderID), tin);
  }
  const cacTin = [...ketQua.values()];
  const khop = cacTin.filter((tin) => (threadID == null || String(tin.threadID) === String(threadID)) &&
    (senderID == null || tin.senderID == null || String(tin.senderID) === String(senderID)));
  const luaChon = khop.length ? khop : cacTin;
  if (luaChon.length > 1) throw new Error("messageID E2EE không duy nhất. Cần threadID và senderID tương ứng.");
  return luaChon[0];
}

module.exports = { ghiTinE2EE, lietKeTinE2EE, timTinE2EE };
