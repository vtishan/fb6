const { kieuTin, kieuMotTrong, kieuEnum } = require("../schema/definitions");

const kieuTransport = {
  BackupMessage: kieuMotTrong(
    {
      metadata: [1, "BackupMetadata"],
      encryptedTransportMessage: [2, "bytes"],
      encryptedTransportEvent: [5, "SubProtocol"],
      encryptedTransportLocallyTransformedMessage: [6, "SubProtocol"],
      miTransportAdminMessage: [7, "SubProtocol"],
    },
    "payload",
    [
      "encryptedTransportMessage",
      "encryptedTransportEvent",
      "encryptedTransportLocallyTransformedMessage",
      "miTransportAdminMessage",
    ],
  ),
  BackupMetadata: kieuTin({
    senderId: [1, "string"],
    messageId: [2, "string"],
    timestampMs: [3, "int64"],
  }),

  // Sự kiện kết nối và thiết bị.
  TransportEvent: kieuMotTrong(
    {
      placeholder: [1, "TransportPlaceholder"],
      event: [2, "TransportEventData"],
    },
    "content",
  ),
  TransportPlaceholder: kieuTin({ type: [1, "PlaceholderType"] }),
  PlaceholderType: kieuEnum({ DECRYPTION_FAILURE: 1, UNAVAILABLE_MESSAGE: 2 }),
  TransportEventData: kieuMotTrong(
    {
      deviceChange: [1, "DeviceChange"],
      icdcAlert: [2, "IcdcAlert"],
    },
    "event",
  ),
  DeviceChange: kieuTin({
    type: [1, "DeviceChangeType"],
    deviceName: [2, "string"],
    devicePlatform: [3, "string"],
    deviceModel: [4, "string"],
  }),
  DeviceChangeType: kieuEnum({ NONE: 0, ADDED: 1, REMOVED: 2, REPLACED: 3 }),
  IcdcAlert: kieuTin({ type: [1, "IcdcAlertType"] }),
  IcdcAlertType: kieuEnum({ NONE: 0, DETECTED: 1, CLEARED: 2 }),

  // Thông tin cập nhật bình chọn từ lớp vận chuyển.
  LocallyTransformedMessage: kieuMotTrong(
    { pollUpdateMessage: [1, "PollUpdateAdminMessage"] },
    "content",
  ),
  PollUpdateAdminMessage: kieuTin({
    pollCreationMessageId: [1, "string"],
    pollUpdateMessageId: [2, "string"],
  }),
};

module.exports = { kieuTransport };
