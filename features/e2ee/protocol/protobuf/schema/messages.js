const { kieuTin } = require("./definitions");

const kieuTinNhan = {
  SenderKeyDistribution: kieuTin({ groupId: [1, "string"], message: [2, "bytes"] }),
  MessageTransport: kieuTin({
    payload: [1, "TransportPayload"],
    protocol: [2, "TransportProtocol"],
  }),
  TransportPayload: kieuTin({ applicationPayload: [1, "SubProtocol"] }),
  SubProtocol: kieuTin({ payload: [1, "bytes"], version: [2, "int32"] }),
  TransportProtocol: kieuTin({
    integral: [1, "TransportIntegral"],
    ancillary: [2, "TransportAncillary"],
  }),
  TransportIntegral: kieuTin({ padding: [1, "bytes"], dsm: [2, "TransportDeviceSent"] }),
  TransportDeviceSent: kieuTin({ destinationJid: [1, "string"] }),
  TransportAncillary: kieuTin({ skdm: [2, "SenderKeyDistribution"] }),

  MessageApplication: kieuTin({
    payload: [1, "ApplicationPayload"],
    metadata: [2, "ApplicationMetadata"],
  }),
  ApplicationPayload: kieuTin({ subProtocol: [4, "ApplicationSubProtocol"] }),
  ApplicationSubProtocol: kieuTin({
    consumerMessage: [2, "SubProtocol"],
    armadillo: [7, "SubProtocol"],
  }),
  ApplicationMetadata: kieuTin({
    frankingKey: [8, "bytes"],
    frankingVersion: [9, "int32"],
    quotedMessage: [10, "QuotedMessage"],
    groupId: [13, "string"],
    groupSize: [14, "uint32"],
    groupIndex: [15, "uint32"],
  }),
  QuotedMessage: kieuTin({
    stanzaId: [1, "string"],
    participant: [3, "string"],
    payload: [4, "ApplicationPayload"],
  }),
  ConsumerApplication: kieuTin({ payload: [1, "ConsumerPayload"] }),
  ConsumerPayload: kieuTin({
    content: [1, "ConsumerContent"],
    applicationData: [2, "ConsumerData"],
  }),
  ConsumerContent: kieuTin({
    messageText: [1, "MessageText"],
    imageMessage: [2, "CaptionedMediaAttachment"],
    extendedText: [5, "ExtendedText"],
    documentMessage: [7, "FileAttachment"],
    audioMessage: [8, "MediaAttachment"],
    videoMessage: [9, "CaptionedMediaAttachment"],
    stickerMessage: [12, "MediaAttachment"],
    reactionMessage: [16, "ReactionMessage"],
    editMessage: [19, "EditMessage"],
  }),
  ArmadilloApplication: kieuTin({ payload: [1, "ArmadilloPayload"] }),
  ArmadilloPayload: kieuTin({ content: [1, "ArmadilloContent"] }),
  ArmadilloContent: kieuTin({
    commonSticker: [1, "CommonSticker"],
    bumpExistingMessage: [11, "BumpExistingMessage"],
  }),
  CommonSticker: kieuTin({ stickerType: [1, "uint32"] }),
  BumpExistingMessage: kieuTin({ key: [1, "MessageKey"] }),
  ConsumerData: kieuTin({ revoke: [1, "RevokeMessage"] }),
  RevokeMessage: kieuTin({ key: [1, "MessageKey"] }),
  EditMessage: kieuTin({
    key: [1, "MessageKey"],
    message: [2, "MessageText"],
    timestampMs: [3, "int64"],
  }),
  ReactionMessage: kieuTin({
    key: [1, "MessageKey"],
    text: [2, "string"],
    senderTimestampMs: [4, "int64"],
  }),
  MessageKey: kieuTin({
    remoteJid: [1, "string"],
    fromMe: [2, "bool"],
    id: [3, "string"],
    participant: [4, "string"],
  }),
  ExtendedText: kieuTin({ text: [1, "MessageText"] }),
  MessageText: kieuTin({ text: [1, "string"], mentions: [4, "Mention", "repeated"] }),
  Mention: kieuTin({ jid: [2, "string"], offset: [3, "uint32"], length: [4, "uint32"] }),
};

module.exports = { kieuTinNhan };
