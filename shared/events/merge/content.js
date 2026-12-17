function tenNguoi(kho, userID, threadID, id) {
  if (id && id === userID) return "Bạn";
  if (!id) return "Người dùng Facebook";
  const contact = kho.doc("contact", id);
  return (
    contact.firstName ||
    contact.name ||
    kho.doc("member", threadID, id).nickname ||
    "Người dùng Facebook"
  );
}

function ganNoiDung(tin, kho, userID) {
  const { senderID, threadID, kind, logMessageData: data } = tin;
  if (tin.type === "read_receipt" && tin.reader === userID) {
    const { reader, ...receipt } = tin;
    return { ...receipt, type: "read" };
  }
  if (tin.logMessageBody) return tin;
  const contact = senderID ? kho.doc("contact", senderID) : {};
  if (kind === "theme_changed") {
    const nickname = senderID && kho.doc("member", threadID, senderID).nickname;
    const actor =
      senderID && senderID === userID
        ? "Bạn"
        : nickname || contact.firstName || contact.name || "Người dùng Facebook";
    const ten = data.themeNameWithSubtitle || data.theme_name_with_subtitle || data.themeName;
    const dich = ten ? ` thành ${ten}${data.themeEmoji ? ` ${data.themeEmoji}` : ""}` : "";
    return { ...tin, logMessageBody: `${actor} đã đổi chủ đề${dich}.` };
  }
  if (kind !== "nickname_changed") return tin;
  const target = data.participant_id;
  const actor = tenNguoi(kho, userID, threadID, senderID);
  const dich =
    senderID && senderID === target
      ? "của mình"
      : target === userID
        ? "của bạn"
        : `của ${tenNguoi(kho, userID, threadID, target)}`;
  return {
    ...tin,
    logMessageBody: data.nickname
      ? `${actor} đã đặt biệt danh ${dich} thành ${data.nickname}.`
      : `${actor} đã xóa biệt danh ${dich}.`,
  };
}

function gopTin(cu, moi) {
  const primary =
    moi.source === "ignition_admin" || (cu.source !== "ignition_admin" && moi.messageID)
      ? moi
      : cu;
  const secondary = primary === moi ? cu : moi;
  const data = { ...secondary.logMessageData };
  for (const [key, value] of Object.entries(primary.logMessageData ?? {}))
    if (value != null || data[key] == null) data[key] = value;
  if (primary.kind === "theme_changed" && data.themeNameWithSubtitle)
    data.theme_name_with_subtitle = data.themeNameWithSubtitle;
  const tin = {
    ...secondary,
    ...primary,
    senderID: primary.senderID ?? secondary.senderID,
    messageID: primary.messageID ?? secondary.messageID,
    timestamp: primary.timestamp ?? secondary.timestamp,
    operationOfflineThreadingID:
      primary.operationOfflineThreadingID ?? secondary.operationOfflineThreadingID,
    isGroup: primary.isGroup ?? secondary.isGroup,
    logMessageBody: primary.logMessageBody || secondary.logMessageBody,
  };
  if (primary.logMessageData || secondary.logMessageData) tin.logMessageData = data;
  if (tin.type === "event") tin.author = tin.senderID;
  return tin;
}

function boSungTacGia(tin, { senderID, messageID, timestamp }) {
  tin.senderID ??= senderID ?? null;
  tin.messageID ??= messageID ?? null;
  tin.timestamp ??= timestamp ?? null;
  if (tin.type === "event") tin.author = tin.senderID;
}

module.exports = { ganNoiDung, gopTin, boSungTacGia };
