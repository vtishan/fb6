const { docSuKienStanza } = require("../events/stanza");

async function phatSuKienStanza(stanza, userID, prekeyDaXuLy, duaSuKien, gui) {
  const { tag, attrs } = stanza;
  const coAck = !prekeyDaXuLy && tag !== "chatstate" && attrs.id && attrs.from;
  const cacTin = docSuKienStanza(stanza, userID).map((suKien, index) => {
    let idTin;
    if (attrs.id && attrs.from) {
      const ma =
        tag === "receipt"
          ? suKien.messageIDs
            ? [...suKien.messageIDs].sort()
            : suKien.messageID
          : [attrs.id, index];
      idTin = JSON.stringify([
        tag,
        attrs.from,
        attrs.participant,
        suKien.receiptType ?? attrs.type,
        ma,
      ]);
    }
    return { idTin, suKien };
  });
  await duaSuKien(
    cacTin,
    coAck
      ? () => {
          const ack = { id: attrs.id, to: attrs.from, class: tag };
          if (attrs.type) ack.type = attrs.type;
          if (attrs.participant) ack.participant = attrs.participant;
          gui({ tag: "ack", attrs: ack });
        }
      : undefined,
  );
}

module.exports = { phatSuKienStanza };
