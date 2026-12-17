const { xemByte } = require("../../../../shared/data");
const { wire } = require("../../protocol/protobuf/wire");

const LegacyMessage = wire.lookupType("LegacyMessage");
const MessageTransport = wire.lookupType("MessageTransport");

function docNoiDung(plaintext, version, appdata) {
  const bytes = xemByte(plaintext);
  if (version === "3") {
    const message = MessageTransport.decode(bytes);
    const integral = message.protocol?.integral;
    const coPadding = integral && Object.hasOwn(integral, "padding");
    if (!coPadding && !(appdata && message.payload?.applicationPayload?.payload?.length)) {
      throw new Error("MessageTransport thiếu padding.");
    }
    return { message, distribution: message.protocol?.ancillary?.skdm };
  }
  if (version !== "2")
    throw new Error(
      `Phiên bản payload Messenger E2EE không được hỗ trợ (${version ?? "trống"}).`,
    );
  const length = bytes.at(-1);
  if (
    !length ||
    length > 16 ||
    length > bytes.length ||
    bytes.subarray(-length).some((byte) => byte !== length)
  ) {
    throw new Error("Padding payload Messenger E2EE không hợp lệ.");
  }
  const message = LegacyMessage.decode(bytes.subarray(0, -length));
  return { message, distribution: message.senderKeyDistribution };
}

module.exports = { docNoiDung };
