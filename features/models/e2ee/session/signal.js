const { senderKeyId } = require("libsignal");

function coPhienE2EE(traCuu, threadID, isGroup) {
  if (!traCuu) return false;
  const { kho, sender } = traCuu;
  return isGroup
    ? Boolean(kho.doc("senderKeys", senderKeyId(`${threadID}@g.us`, sender)))
    : Boolean(kho.doc("sessions", `${threadID}.1`));
}

module.exports = { coPhienE2EE };
