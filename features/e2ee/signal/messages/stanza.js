const mauJidThietBi = /^([1-9]\d*)(?:[.:](\d+))?@msgr$/;

function docJid(jid) {
  const khop = mauJidThietBi.exec(jid ?? "");
  const device = Number(khop?.[2] ?? 0);
  if (!khop || khop[1].length > 20 || khop[2]?.length > 5 || device > 65535) {
    throw new Error("JID thiết bị Messenger không hợp lệ.");
  }
  return { userId: khop[1], device };
}

function cachDocTin(stanza, thietBi) {
  const { from, participant, recipient, id, t } = stanza.attrs;
  const appdata = stanza.tag === "appdata";
  const coTimestamp = /^(?:0|[1-9]\d*)$/.test(t ?? "");
  if (!id || (!coTimestamp && !appdata))
    throw new Error("Stanza message thiếu ID hoặc timestamp.");
  const isGroup = /^[1-9][\d-]*@g\.us$/.test(from ?? "");
  const sender = docJid(isGroup ? participant : from);
  const fromMe = sender.userId === String(thietBi.userId);
  const threadId = isGroup
    ? from.slice(0, -5)
    : recipient && fromMe
      ? docJid(recipient).userId
      : sender.userId;
  return {
    sender,
    fromMe,
    from,
    participant: isGroup ? participant : undefined,
    recipient: fromMe ? recipient : undefined,
    id,
    threadId,
    isGroup,
    timestamp: coTimestamp ? (BigInt(t) * 1000n).toString() : String(Date.now()),
    ...(appdata && { appdata }),
  };
}

function khoaStanzaTin({ from, participant, id }, count) {
  return JSON.stringify(
    count === undefined ? [from, participant, id] : [from, participant, id, count],
  );
}

function diaChiTin({ id, from, participant }) {
  return participant ? { id, to: from, participant } : { id, to: from };
}

function phanHoiTin(stanza, { context, unavailable }) {
  const attrs = diaChiTin(context);
  if (stanza.tag === "appdata")
    return { tag: "receipt", attrs: { ...attrs, category: "peer_appdata" } };
  if (unavailable) {
    attrs.class = "message";
    if (stanza.attrs.type) attrs.type = stanza.attrs.type;
    return { tag: "ack", attrs };
  }
  if (context.fromMe) {
    attrs.type = "sender";
    if (!context.isGroup) attrs.recipient = `${context.sender.userId}@msgr`;
  }
  return { tag: "receipt", attrs };
}

module.exports = { mauJidThietBi, cachDocTin, khoaStanzaTin, diaChiTin, phanHoiTin };
