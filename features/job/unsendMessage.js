const { setTimeout: doi } = require("node:timers/promises");
const { laAdapter, goiAdapter } = require("../models/job/adapter");
const { phatPayloadE2EE } = require("../models/e2ee");
const { guiTacVuLightspeed, xacNhanTacVu } = require("../models/lightspeed");
const { kiemTraSignal, voiCallback } = require("../models/job/operation");
const { docTin, docTinE2EE } = require("../models/job");

module.exports = (context) => function unsendMessage(messageID, options = {}, callback, adapterCallback) {
  const adapter = context.choPhepAdapter && laAdapter(messageID, "unsendMessage") ? messageID : null;
  if (adapter) {
    messageID = options;
    options = callback === undefined ? {} : callback;
    callback = adapterCallback;
    if (typeof options === "boolean") options = { isGroup: options };
  } else if (typeof options === "function") {
    callback = options;
    options = {};
  } else if (typeof options === "number") {
    options = { delay: options };
  }

  try {
    const { tin, messageID: id } = docTin(messageID);
    if (!options || typeof options !== "object" || (!adapter && Array.isArray(options))) {
      throw new TypeError("Tùy chọn thu hồi không hợp lệ.");
    }
    options = { ...options };
    const signalTacVu = kiemTraSignal(options.signal);
    if (adapter) {
      const promise = goiAdapter(adapter, "unsendMessage", [id, options], options, 1,
        "Thao tác thu hồi tin nhắn đã bị hủy.");
      return voiCallback(promise, callback, true);
    }

    const { delay = 0, syncGroup = 1 } = options;
    if (!Number.isSafeInteger(delay) || delay < 0 || delay > 0x7fff_ffff) {
      throw new RangeError("delay phải là số mili giây nguyên từ 0 đến 2147483647.");
    }
    const phien = context.layPhien();
    const signalPhien = phien?.signal;
    const signal = signalTacVu && signalPhien ? AbortSignal.any([signalTacVu, signalPhien]) :
      signalTacVu ?? signalPhien;
    signal?.throwIfAborted();
    const promise = Promise.try(async () => {
      if (delay) await doi(delay, undefined, { signal });
      if (!phien) throw new Error("Chưa mở phiên Messenger để thu hồi tin nhắn.");
      const { threadID, isE2EE, isGroup, senderID } = docTinE2EE(phien, id, tin, options);
      if (isE2EE) {
        const { e2ee } = phien;
        if (!e2ee) throw new Error("Chưa mở phiên E2EE để thu hồi tin nhắn.");
        if (senderID != null && String(senderID) !== e2ee.thietBi.userId) {
          throw new Error("Chỉ có thể thu hồi tin nhắn E2EE do tài khoản này gửi.");
        }
        const payload = { applicationData: { revoke: { key: { fromMe: true, id } } } };
        await phatPayloadE2EE(e2ee, payload, {
          threadID, isGroup,
          signal, attrs: { type: "text", edit: "7" }, maHoaNhom: false,
        });
        return { success: true, messageID: id };
      }

      const { lightspeed } = phien;
      if (!lightspeed) throw new Error("Chưa mở phiên Lightspeed để thu hồi tin nhắn.");
      if (!Number.isSafeInteger(syncGroup) || syncGroup < 1) {
        throw new TypeError("syncGroup phải là số nguyên dương.");
      }
      const task = {
        label: "33",
        queue_name: "unsend_message",
        payload: JSON.stringify({ message_id: id, sync_group: syncGroup }),
      };
      return guiTacVuLightspeed(lightspeed, task, xacNhanTacVu({ success: true, messageID: id }), signal);
    });
    return voiCallback(promise, callback, true);
  } catch (loi) {
    return voiCallback(Promise.reject(loi), callback, true);
  }
};
