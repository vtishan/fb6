const { schema } = require("./schema");

const appType = schema.lookupType("MessageApplication");
const consumerType = schema.lookupType("ConsumerApplication");
const armadilloType = schema.lookupType("ArmadilloApplication");
const backupType = schema.lookupType("BackupMessage");
const transportType = schema.lookupType("TransportEvent");
const localType = schema.lookupType("LocallyTransformedMessage");
const adminType = schema.lookupType("MiTransportAdminMessage");

// Bộ định dạng tin nhắn đọc nội dung của các kiểu này bằng schema trong ../wire.js.
const tinDaHoTro = new Set([
  "messageText",
  "imageMessage",
  "extendedTextMessage",
  "documentMessage",
  "audioMessage",
  "videoMessage",
  "stickerMessage",
  "reactionMessage",
  "editMessage",
  "revoke",
  "commonSticker",
  "bumpExistingMessage",
]);

function thuDoc(type, bytes, oneofs = false) {
  if (!bytes?.length) return;
  try {
    return type.toObject(type.decode(bytes), { enums: String, longs: String, oneofs });
  } catch {
    // Các envelope cũ dùng lại số trường của nhau, nên thử kiểu kế tiếp nếu không khớp.
  }
}

function congKhai(value) {
  if (Array.isArray(value)) return value.map(congKhai);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => !ArrayBuffer.isView(item))
      .map(([key, item]) => [key, congKhai(item)]),
  );
}

function docAdmin(bytes) {
  const admin = thuDoc(adminType, bytes, true);
  if (admin?.content) return { admin: admin.content, data: admin[admin.content] };
}

function docTransport(bytes) {
  const transport = thuDoc(transportType, bytes);
  const device = transport?.event?.deviceChange;
  if (
    transport?.placeholder?.type ||
    (device && Object.keys(device).length) ||
    transport?.event?.icdcAlert?.type
  ) {
    return { transport };
  }
}

function docBackup(bytes, doSau) {
  const backup = thuDoc(backupType, bytes);
  if (!backup) return;
  const transport = docTransport(backup.encryptedTransportEvent?.payload);
  if (transport) return transport;
  const local = thuDoc(
    localType,
    backup.encryptedTransportLocallyTransformedMessage?.payload,
  )?.pollUpdateMessage;
  if (local) return { rawType: "locallyTransformedMessage", data: local };
  const admin = backup.miTransportAdminMessage?.payload;
  if (admin?.length) {
    const nested = thuDoc(backupType, admin);
    if (
      nested?.metadata &&
      (nested.encryptedTransportEvent ||
        nested.encryptedTransportMessage ||
        nested.encryptedTransportLocallyTransformedMessage ||
        nested.miTransportAdminMessage)
    ) {
      const info = docPayloadSuKien(admin, doSau + 1);
      if (info.rawType !== "unknown") return info;
    }
    const info = docAdmin(admin);
    if (info) {
      const { senderId, messageId, timestampMs } = backup.metadata ?? {};
      return { ...info, metadata: { senderId, messageId, timestampMs } };
    }
  }
  if (backup.encryptedTransportMessage?.length) {
    const info = docPayloadSuKien(backup.encryptedTransportMessage, doSau + 1);
    if (info.rawType !== "unknown") return info;
  }
}

function docUngDung(type, bytes, appBytes) {
  const { payload } = thuDoc(type, bytes) ?? {};
  const [rawType, data] =
    Object.entries(payload?.content ?? payload?.applicationData ?? {})[0] ?? [];
  if (tinDaHoTro.has(rawType)) return { appBytes };
  if (rawType) return { rawType, data: congKhai(data) };
  if (payload?.signal)
    return { rawType: "signal", data: { signalType: Object.keys(payload.signal)[0] } };
  if (payload?.subProtocol) return { rawType: "subProtocol" };
}

function docPayloadSuKien(bytes, doSau = 0) {
  if (doSau >= 8) return { rawType: "unknown" };
  const app = thuDoc(appType, bytes);
  const sub = app?.payload?.subProtocol;
  if (sub?.consumerMessage?.payload?.length) {
    return (
      docUngDung(consumerType, sub.consumerMessage.payload, bytes) ?? { rawType: "unknown" }
    );
  }
  if (sub?.armadillo?.payload?.length) {
    const armadillo = sub.armadillo.payload;
    return (
      docBackup(armadillo, doSau) ??
      docUngDung(armadilloType, armadillo, bytes) ??
      docTransport(armadillo) ??
      docAdmin(armadillo) ?? { rawType: "unknown" }
    );
  }
  const setting =
    app?.metadata?.chatEphemeralSetting ??
    app?.metadata?.ephemeralSettingList?.ephemeralSetting;
  if (setting && Object.keys(setting).length)
    return { rawType: "chatEphemeralSetting", data: setting };
  const info = docBackup(bytes, doSau) ?? docTransport(bytes) ?? docAdmin(bytes);
  if (info) return info;
  if (app?.payload?.signal) return { rawType: "signal" };
  if (sub) return { rawType: "subProtocol", data: { protocol: Object.keys(sub)[0] } };
  return { rawType: "unknown" };
}

module.exports = { docPayloadSuKien };
