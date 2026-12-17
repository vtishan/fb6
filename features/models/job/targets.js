const { timTinE2EE } = require("../e2ee/session/messages");
const { coPhienE2EE } = require("../e2ee/session/signal");

function docDichE2EE(phien, threadID, options, fields = phien?.khoHopThu?.doc("thread", threadID)) {
  const nhom = phien?.e2eeThreads?.get(threadID);
  const isGroup = nhom ?? Boolean(options.isGroup ?? (!fields?.deleted && fields?.isGroup));
  const isE2EE = options.isE2EE ?? (nhom !== undefined || (fields?.isE2EE === true && !fields.deleted) ||
    coPhienE2EE(phien?.traCuuE2EE, threadID, isGroup) || Boolean(phien?.e2ee && !phien.coLightspeed && !phien.lightspeed));
  return { isE2EE, isGroup };
}

function docTinE2EE(phien, messageID, tin, options) {
  const threadIDGoc = options.threadID ?? tin?.threadID;
  for (const ten of ["isGroup", "isE2EE"]) {
    if (options[ten] != null && typeof options[ten] !== "boolean") throw new TypeError(`${ten} phải là boolean.`);
  }
  const daLuu = phien && timTinE2EE(phien, messageID, threadIDGoc, options.senderID ?? tin?.senderID);
  const kiemTraTrung = (ten, ...giaTri) => {
    const coMat = giaTri.filter((v) => v != null);
    if (coMat.some((v) => String(v) !== String(coMat[0]))) {
      throw new TypeError(`${ten} không khớp thông tin tin nhắn.`);
    }
  };
  kiemTraTrung("threadID", options.threadID, tin?.threadID, daLuu?.threadID);
  kiemTraTrung("isE2EE", options.isE2EE, tin?.isE2EE, daLuu && true);
  kiemTraTrung("isGroup", options.isGroup, tin?.isGroup, daLuu?.isGroup);
  kiemTraTrung("senderID", options.senderID, tin?.senderID, daLuu?.senderID);
  kiemTraTrung("senderJID", options.senderJID, tin?.senderJID, daLuu?.senderJID);
  const threadID = threadIDGoc ?? daLuu?.threadID;
  const isGroup = daLuu?.isGroup ?? options.isGroup ?? tin?.isGroup;
  const dich = threadID == null ? { isGroup: Boolean(isGroup), isE2EE: false } :
    docDichE2EE(phien, String(threadID), { isGroup });
  kiemTraTrung("isGroup", isGroup, dich.isGroup);
  return {
    threadID, isGroup: dich.isGroup,
    isE2EE: options.isE2EE ?? tin?.isE2EE ?? Boolean(daLuu || (!messageID.startsWith("mid.") && dich.isE2EE)),
    senderID: daLuu?.senderID ?? options.senderID ?? tin?.senderID,
    senderJID: daLuu?.senderJID ?? options.senderJID ?? tin?.senderJID,
  };
}

module.exports = { docDichE2EE, docTinE2EE };
