const { gioiHanTai } = require("../download/decrypt");

const tepMedia = new WeakMap();
const mimeMacDinh = {
  sticker: "image/webp",
  photo: "image/jpeg",
  animated_image: "video/mp4",
  video: "video/mp4",
  audio: "audio/ogg",
  file: "application/octet-stream",
};

function ganNguonTai(
  tep,
  taiTep,
  { mediaType, directPath, url, mediaKey, fileSha256, fileEncSha256 },
) {
  if (
    taiTep &&
    mediaKey?.length === 32 &&
    fileSha256?.length === 32 &&
    fileEncSha256?.length === 32 &&
    (directPath || url)
  ) {
    // Khóa media chỉ tồn tại trong WeakMap và closure của download.
    const file = {
      mediaType,
      directPath,
      url,
      mediaKey: Buffer.from(mediaKey),
      fileSha256: Buffer.from(fileSha256),
      fileEncSha256: Buffer.from(fileEncSha256),
    };
    const nguon = { taiTep, file, link: null };
    tepMedia.set(tep, nguon);
    Object.defineProperty(tep, "download", {
      value: async (options) => {
        if (nguon.link) {
          const data = await nguon.link.doc({
            ...options,
            maxBytes: gioiHanTai(options?.maxBytes),
          });
          if (data) return data;
        }
        return taiTep(file, options);
      },
    });
  }
}

async function ganLinkMedia(tep, khoLink, signal) {
  const nguon = tepMedia.get(tep);
  const maxBytes =
    Number.isSafeInteger(tep.size) && tep.size > 0
      ? Math.min(tep.size, gioiHanTai())
      : undefined;
  const mime =
    /^(?:image\/(?:webp|png|jpeg|gif|avif|heic|heif)|(?:audio|video)\/[\w.+-]+)$/i.test(
      tep.mimeType ?? "",
    ) ||
    (tep.type === "file" && /^[\w.+-]+\/[\w.+-]+$/.test(tep.mimeType ?? ""))
      ? tep.mimeType.toLowerCase()
      : mimeMacDinh[tep.type];
  const link = await khoLink.them(
    (tepLuu, signalKho) =>
      nguon.taiTep(
        nguon.file,
        {
          signal: signal ? AbortSignal.any([signal, signalKho]) : signalKho,
          maxBytes,
        },
        tepLuu,
      ),
    mime,
    tep.type,
  );
  nguon.link = link;
  tep.url = link.url;
  if (tep.type === "sticker" || (tep.type === "photo" && !tep.previewUrl))
    tep.previewUrl = link.url;
  delete tep.mediaError;
}

module.exports = { ganNguonTai, ganLinkMedia };
