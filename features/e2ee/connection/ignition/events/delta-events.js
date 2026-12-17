const { taoThongTin, taoLog } = require("../../../../../shared/delta");
const { docAdmin } = require("../../../messages/events/admin");
const { idThread, docDauTin } = require("./delta-fields");
const { suKienThanhVien } = require("./group-membership");
const { suKienHoatDong } = require("./message-activity");
const { suKienCaiDat } = require("./thread-settings");

const cacSuKien = new Map(
  Object.entries({
    ...suKienCaiDat,
    ...suKienThanhVien,
    ...suKienHoatDong,
  }),
);

function docDeltaIgnition(delta, kho) {
  const rawType = delta.__typename;
  const xuLy = cacSuKien.get(rawType);
  if (!xuLy) return [];
  const threadID = idThread(delta);
  if (!threadID && rawType !== "FBUpdateE2EEPaymentsXMAMessagingPayload") return [];
  const thread = threadID ? kho.doc("thread", threadID) : {};
  const { senderID, messageID, timestamp, operationOfflineThreadingID } = docDauTin(delta);
  const thongTin = taoThongTin(
    threadID,
    delta.is_msgr_e2ee_group_thread ?? thread.isGroup,
    senderID,
    messageID,
    timestamp,
  );
  const body = delta.message?.content?.xmat?.text;
  const common = {
    isE2EE: true,
    encrypted: false,
    commandEligible: false,
    source: "ignition",
    operationOfflineThreadingID,
  };
  const admin = (loai, data, patch) => [
    {
      ...docAdmin({ ...thongTin, ...patch }, loai, data),
      ...common,
      ...(typeof body === "string" && { logMessageBody: body }),
    },
  ];
  const log = (kind, data, logType, patch) => [
    { ...taoLog({ ...thongTin, ...patch }, kind, rawType, data, logType), ...common },
  ];
  const event = (kind, type, data, patch) => [
    { ...thongTin, ...common, ...patch, kind, type, ...data },
  ];
  const group = { isGroup: true };
  return xuLy(delta, {
    admin,
    log,
    event,
    group,
    thongTin,
    common,
    rawType,
    threadID,
    thread,
    senderID,
    timestamp,
    kho,
  });
}

module.exports = { docDeltaIgnition };
