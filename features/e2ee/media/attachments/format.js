const { taoTep } = require("../../../../shared/delta");
const { xemByte } = require("../../../../shared/data");
const { wire } = require("../../protocol/protobuf/wire");
const { docUrlHttps } = require("../routing/url");
const { ganNguonTai } = require("./download-source");

const loaiMedia = [
  ["stickerMessage", "sticker", "StickerTransport", "sticker"],
  ["imageMessage", "photo", "ImageTransport", "image"],
  ["videoMessage", "video", "VideoTransport", "video"],
  ["audioMessage", "audio", "AudioTransport", "audio"],
  ["documentMessage", "file", "DocumentTransport", "document"],
].map(([truong, loai, transport, mediaType]) => [
  truong,
  loai,
  wire.lookupType(transport),
  mediaType,
]);

function kichThuoc(value) {
  return value > 0 && value < 0xffffffff ? value : null;
}

function docTepMedia(raw, type, mediaType, transport, taiTep) {
  const payload = transport && raw.media?.payload;
  const { integral, ancillary } = payload?.length ? transport.decode(payload) : {};
  const file = transport ? integral?.transport?.integral : raw;
  const metadata = transport ? integral?.transport?.ancillary : raw;
  const { width, height, gifPlayback, seconds } = (transport ? ancillary : raw) ?? {};
  const { url, mediaKey, fileSha256, fileEncSha256, directPath } = file ?? {};
  const thumbnail = transport ? metadata?.thumbnail?.jpeg : raw.thumbnail;
  const receiverFetchId = transport
    ? integral?.receiverFetchId || ancillary?.receiverFetchId
    : raw.receiverFetchId;
  const id = transport ? metadata?.objectId : raw.id;
  const thumbnailMime = !transport && type === "sticker" ? "image/png" : "image/jpeg";
  const rong = kichThuoc(width),
    cao = kichThuoc(height);
  if (gifPlayback) {
    type = "animated_image";
    mediaType = "gif";
  }
  const encrypted = Boolean(mediaKey?.length);
  const publicUrl = encrypted ? null : (docUrlHttps(url)?.href ?? null);
  let preview = null;
  if (type === "sticker") preview = publicUrl;
  else if (thumbnail?.length)
    preview = `data:${thumbnailMime};base64,${xemByte(thumbnail).toString("base64")}`;
  const tep = taoTep(type, {
    ID:
      id ||
      receiverFetchId ||
      (fileSha256?.length ? xemByte(fileSha256).toString("base64url") : null),
    filename: raw.filename || null,
    url: publicUrl,
    previewUrl: preview,
    width: rong,
    height: cao,
    previewWidth:
      kichThuoc(transport ? metadata?.thumbnail?.width : raw.thumbnailWidth) ?? rong,
    previewHeight:
      kichThuoc(transport ? metadata?.thumbnail?.height : raw.thumbnailHeight) ?? cao,
  });
  if (metadata?.mimetype) tep.mimeType = metadata.mimetype;
  if (metadata && Object.hasOwn(metadata, "fileLength") && metadata.fileLength != null) {
    const giaTri = metadata.fileLength.toString();
    const size = Number(giaTri);
    tep.size = Number.isSafeInteger(size) ? size : giaTri;
  }
  if (gifPlayback || (transport ? integral?.animated : raw.animated)) tep.isAnimated = true;
  if (seconds) tep.duration = seconds;
  if (receiverFetchId) tep.receiverFetchId = receiverFetchId;
  if (encrypted) tep.encrypted = true;
  ganNguonTai(tep, taiTep, { mediaType, directPath, url, mediaKey, fileSha256, fileEncSha256 });
  return tep;
}

function docMedia(noiDung, taiTep, legacy = false) {
  const attachments = [];
  let text, quote;
  for (const [truong, loaiTep, transport, mediaType] of loaiMedia) {
    const tep = noiDung?.[truong];
    if (!tep) continue;
    attachments.push(docTepMedia(tep, loaiTep, mediaType, legacy ? null : transport, taiTep));
    if (legacy) {
      if (tep.caption && !text) text = { text: tep.caption };
      quote ??= tep.context;
    } else {
      text ??= tep.caption;
    }
  }
  return { text, attachments, ...(legacy && { quote }) };
}

const docLegacyMedia = (noiDung, taiTep) => docMedia(noiDung, taiTep, true);

module.exports = { docConsumerMedia: docMedia, docLegacyMedia };
