const { kieuTin, kieuMotTrong, kieuEnum } = require("../schema/definitions");

const kieuUngDung = {
  MessageApplication: kieuTin({
    payload: [1, "ApplicationPayload"],
    metadata: [2, "ApplicationMetadata"],
  }),
  ApplicationPayload: kieuMotTrong(
    {
      coreContent: [1, "EmptyMessage"],
      signal: [2, "EmptyMessage"],
      applicationData: [3, "EmptyMessage"],
      subProtocol: [4, "ApplicationSubProtocol"],
    },
    "content",
  ),
  // Các nhánh này chỉ cần kiểm tra sự hiện diện của message.
  EmptyMessage: kieuTin({}),
  ApplicationSubProtocol: kieuMotTrong(
    {
      consumerMessage: [2, "SubProtocol"],
      businessMessage: [3, "EmptyMessage"],
      paymentMessage: [4, "EmptyMessage"],
      multiDevice: [5, "EmptyMessage"],
      voip: [6, "EmptyMessage"],
      armadillo: [7, "SubProtocol"],
    },
    "subProtocol",
  ),
  ApplicationMetadata: kieuMotTrong(
    {
      chatEphemeralSetting: [1, "EphemeralSetting"],
      ephemeralSettingList: [2, "EphemeralSettingMap"],
      ephemeralSharedSecret: [3, "bytes"],
    },
    "ephemeral",
  ),
  EphemeralSetting: kieuTin({
    ephemeralExpiration: [2, "uint32"],
    ephemeralSettingTimestamp: [3, "int64"],
    isEphemeralSettingReset: [4, "bool"],
    ephemeralityType: [5, "EphemeralityType"],
  }),
  EphemeralityType: kieuEnum({
    UNKNOWN: 0,
    SEEN_ONCE: 1,
    SEEN_BASED_WITH_TIMER: 2,
    SEND_BASED_WITH_TIMER: 3,
  }),
  EphemeralSettingMap: kieuTin({ ephemeralSetting: [2, "EphemeralSetting"] }),
};

module.exports = { kieuUngDung };
