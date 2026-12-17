const { kieuTin } = require("./definitions");

function kieuMedia(metadata, integral = "MediaIntegral") {
  return kieuTin({ integral: [1, integral], ...(metadata && { ancillary: [2, metadata] }) });
}

const kieuTepDinhKem = {
  MediaAttachment: kieuTin({ media: [1, "SubProtocol"] }),
  CaptionedMediaAttachment: kieuTin({ media: [1, "SubProtocol"], caption: [2, "MessageText"] }),
  FileAttachment: kieuTin({ media: [1, "SubProtocol"], filename: [2, "string"] }),
  MediaTransport: kieuTin({ integral: [1, "MediaFile"], ancillary: [2, "MediaMetadata"] }),
  MediaIntegral: kieuTin({ transport: [1, "MediaTransport"] }),
  MediaFile: kieuTin({
    fileSha256: [1, "bytes"],
    mediaKey: [2, "bytes"],
    fileEncSha256: [3, "bytes"],
    directPath: [4, "string"],
  }),
  MediaMetadata: kieuTin({
    fileLength: [1, "uint64"],
    mimetype: [2, "string"],
    thumbnail: [3, "MediaThumbnail"],
    objectId: [4, "string"],
  }),
  MediaThumbnail: kieuTin({ jpeg: [1, "bytes"], width: [3, "uint32"], height: [4, "uint32"] }),
  StickerTransport: kieuMedia("StickerMetadata", "StickerIntegral"),
  StickerIntegral: kieuTin({
    transport: [1, "MediaTransport"],
    animated: [2, "bool"],
    receiverFetchId: [3, "string"],
  }),
  StickerMetadata: kieuTin({
    height: [2, "uint32"],
    width: [3, "uint32"],
    receiverFetchId: [8, "string"],
  }),
  ImageTransport: kieuMedia("ImageMetadata"),
  ImageMetadata: kieuTin({ height: [1, "uint32"], width: [2, "uint32"] }),
  VideoTransport: kieuMedia("VideoMetadata"),
  VideoMetadata: kieuTin({
    seconds: [1, "uint32"],
    gifPlayback: [3, "bool"],
    height: [4, "uint32"],
    width: [5, "uint32"],
  }),
  AudioTransport: kieuMedia("AudioMetadata"),
  AudioMetadata: kieuTin({ seconds: [1, "uint32"] }),
  DocumentTransport: kieuMedia(),
};

module.exports = { kieuTepDinhKem };
