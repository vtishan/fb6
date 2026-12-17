const { kieuTin, kieuEnum } = require("../schema/definitions");

const kieuChung = {
  SubProtocol: kieuTin({ payload: [1, "bytes"], version: [2, "int32"] }),
  MessageText: kieuTin({
    text: [1, "string"],
    mentionedJid: [2, "string", "repeated"],
    commands: [3, "Command", "repeated"],
    mentions: [4, "Mention", "repeated"],
  }),
  Command: kieuTin({
    commandType: [1, "CommandType"],
    offset: [2, "uint32"],
    length: [3, "uint32"],
    validationToken: [4, "string"],
  }),
  CommandType: kieuEnum({ EVERYONE: 1, SILENT: 2, AI: 3, AI_IMAGINE: 4 }),
  Mention: kieuTin({
    mentionType: [1, "MentionType"],
    mentionedJid: [2, "string"],
    offset: [3, "uint32"],
    length: [4, "uint32"],
  }),
  MentionType: kieuEnum({ PROFILE: 0 }),
  MessageKey: kieuTin({
    remoteJid: [1, "string"],
    fromMe: [2, "bool"],
    id: [3, "string"],
    participant: [4, "string"],
  }),
};

module.exports = { kieuChung };
