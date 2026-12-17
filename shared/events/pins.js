const { taoLog } = require("../delta");
const { docOTID } = require("../ids");

function docDichGhim(data) {
  const legacy = data.pinnedMessageId;
  return {
    pinned_message_id:
      data.pinned_message_id ??
      (typeof legacy === "string" && /^mid\.\S+$/.test(legacy) ? legacy : null),
    pinned_message_otid: docOTID(data.pinned_message_otid ?? legacy),
  };
}

function taoGhimTin(thongTin, rawType, action, data) {
  const pinAction = { PINNED: "pin", UNPINNED: "unpin" }[action] ?? null;
  const kind =
    { pin: "message_pinned", unpin: "message_unpinned" }[pinAction] ?? "message_pin_changed";
  const { pinnedMessageId, ...details } = data;
  if (pinnedMessageId && !docOTID(pinnedMessageId)) details.pinnedMessageId = pinnedMessageId;
  return taoLog(thongTin, kind, rawType, details, "log:generic-admin-text", {
    ...docDichGhim(data),
    message_type: "pin_messages_v2",
    pin_action: pinAction,
  });
}

module.exports = { taoGhimTin };
