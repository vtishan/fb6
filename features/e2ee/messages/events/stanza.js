const { taoThongTin } = require("../../../../shared/delta");
const { cacNut, timNut } = require("../../protocol/wap/stanza");
const { docAdmin } = require("./admin");
const { taoLogE2EE } = require("./log");
const { docDiaChi } = require("./identifiers");

const attrsCongKhai = [
  "id",
  "from",
  "participant",
  "type",
  "t",
  "jid",
  "action",
  "mode",
  "value",
  "media",
];

function cayThongBao({ tag, attrs = {}, content }, doSau = 0) {
  const thongBao = { tag: tag.slice(0, 100), attrs: {} };
  for (const ten of attrsCongKhai) {
    if (typeof attrs[ten] === "string") thongBao.attrs[ten] = attrs[ten].slice(0, 256);
  }
  if (doSau < 4 && Array.isArray(content)) {
    thongBao.children = content.slice(0, 100).map((nut) => cayThongBao(nut, doSau + 1));
  }
  return thongBao;
}

function docThongBao(thongTin, stanza) {
  const { type: notificationType } = stanza.attrs;
  const chung = { encrypted: false, notificationType, source: "wap" };
  const nhom = notificationType === "group" || notificationType === "w:gp2";
  const cacThayDoiNhom = cacNut(stanza);
  const cacThayDoi = nhom && cacThayDoiNhom.length ? cacThayDoiNhom : [stanza];
  return cacThayDoi.map((nut) => {
    const ids = cacNut(nut)
      .filter((muc) => muc.tag === "participant")
      .map((muc) => docDiaChi(muc.attrs?.jid).threadID)
      .filter(Boolean);
    const chuoi = Buffer.isBuffer(nut.content)
      ? nut.content.toString("utf8")
      : typeof nut.content === "string"
        ? nut.content
        : undefined;
    let tin;
    if (nhom) {
      switch (nut.tag) {
        case "subject":
          tin = docAdmin(thongTin, "groupNameChanged", {
            groupName: chuoi ?? nut.attrs?.subject ?? "",
          });
          break;
        case "promote":
        case "demote":
          tin = docAdmin(thongTin, "groupAdminChanged", {
            targetUserId: ids,
            action: nut.tag === "promote" ? "ADDED" : "REMOVED",
          });
          break;
        case "add":
        case "remove":
          tin = docAdmin(thongTin, "groupParticipantChanged", {
            targetUserId: ids,
            action: nut.tag === "add" ? "ADDED" : "REMOVED",
          });
          break;
        case "member_add_mode":
        case "memberAddMode": {
          const mode = chuoi ?? nut.attrs?.value ?? nut.attrs?.mode;
          tin = docAdmin(thongTin, "groupMembershipAddModeChanged", {
            mode: { admin_add: "ADMINS_ONLY", all_member_add: "ALL_MEMBERS" }[mode] ?? mode,
          });
          break;
        }
      }
    }
    return {
      ...(tin ?? taoLogE2EE(thongTin, "notification", nut.tag, { notification: cayThongBao(nut) })),
      ...chung,
    };
  });
}

function docSuKienStanza(stanza, userID) {
  const { tag, attrs } = stanza;
  const { isGroup, threadID } = docDiaChi(attrs.from);
  const senderID = docDiaChi(attrs.participant ?? (isGroup ? null : attrs.from)).threadID;
  const timestamp = /^\d+$/.test(attrs.t ?? "")
    ? (BigInt(attrs.t) * 1000n).toString()
    : String(Date.now());
  const thongTin = {
    ...taoThongTin(threadID, isGroup, senderID, attrs.id, timestamp),
    chatJid: attrs.from,
    senderJid: attrs.participant ?? attrs.from,
  };
  if (tag === "notification") return docThongBao(thongTin, stanza);
  const chung = { ...thongTin, isE2EE: true, commandEligible: false };
  if (tag === "chatstate") {
    const state = cacNut(stanza).find((nut) => nut.tag === "composing" || nut.tag === "paused");
    if (!state || !threadID) return [];
    const isTyping = state.tag === "composing";
    const status = isTyping
      ? state.attrs?.media === "audio"
        ? "recording_audio"
        : "typing"
      : "idle";
    return [
      {
        ...chung,
        type: "typ",
        kind: "typing",
        encrypted: false,
        isTyping,
        status,
        from: senderID,
        fromMobile: false,
      },
    ];
  }
  const receiptType = attrs.type || "delivery";
  const messageIDs = [
    ...new Set(
      [attrs.id, ...cacNut(timNut(stanza, "list")).map((nut) => nut.attrs?.id)].filter(Boolean),
    ),
  ];
  const receipt = {
    ...chung,
    kind: `${receiptType}_receipt`,
    receiptType,
    category: attrs.category,
    encrypted: true,
  };
  if (receiptType === "delivery") {
    return messageIDs.length
      ? [
          {
            ...receipt,
            type: "delivery_receipt",
            messageIDs,
            deliveredWatermarkTimestampMs: timestamp,
          },
        ]
      : [];
  }
  return messageIDs.map((messageID) => {
    if (receiptType === "read" || receiptType === "read-self") {
      const own =
        receiptType === "read-self" || (senderID != null && senderID === String(userID));
      return {
        ...receipt,
        type: own ? "read" : "read_receipt",
        messageID,
        time: timestamp,
        ...(own ? {} : { reader: senderID }),
      };
    }
    return { ...receipt, type: "e2ee_receipt", messageID };
  });
}

module.exports = { docSuKienStanza };
