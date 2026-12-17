const { taoTep } = require("../../../../shared/delta");
const { docConsumerMedia } = require("../../media/attachments/format");
const { wire } = require("../../protocol/protobuf/wire");

const consumerType = wire.lookupType("ConsumerApplication");

const armadilloType = wire.lookupType("ArmadilloApplication");
const nhanSticker = [undefined, "SMALL_LIKE", "MEDIUM_LIKE", "LARGE_LIKE"];

function docTinApp(payload, taiTep) {
  const subProtocol = payload?.subProtocol;
  const content = subProtocol?.consumerMessage?.payload;
  if (!content?.length) {
    const armadillo = subProtocol?.armadillo?.payload;
    if (!armadillo?.length) return null;
    const noiDung = armadilloType.decode(armadillo).payload?.content;
    if (noiDung?.bumpExistingMessage) return { bumped: noiDung.bumpExistingMessage };
    const sticker = noiDung?.commonSticker;
    if (!sticker) return null;
    const tep = taoTep("sticker");
    tep.stickerType = nhanSticker[sticker.stickerType] ?? sticker.stickerType;
    return { attachments: [tep] };
  }
  const { payload: message } = consumerType.decode(content);
  const noiDung = message?.content;
  const { text: caption, attachments } = docConsumerMedia(noiDung, taiTep);
  return {
    text: noiDung?.messageText ?? noiDung?.extendedText?.text ?? caption,
    revoked: message?.applicationData?.revoke?.key?.id,
    edited: noiDung?.editMessage,
    attachments,
    reaction: noiDung?.reactionMessage,
  };
}

module.exports = { docTinApp };
