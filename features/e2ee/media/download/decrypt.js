const {
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  timingSafeEqual,
} = require("node:crypto");

const byteMediaToiDa = 64 * 1024 * 1024;
const khoaMedia = {
  sticker: "WhatsApp Image Keys",
  image: "WhatsApp Image Keys",
  video: "WhatsApp Video Keys",
  gif: "WhatsApp Video Keys",
  audio: "WhatsApp Audio Keys",
  document: "WhatsApp Document Keys",
};
const loiQuaTai = () => new Error("Media vượt quá giới hạn tải.");

function gioiHanTai(maxBytes = byteMediaToiDa) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 0x7fffffff - 26) {
    throw new RangeError("maxBytes media không hợp lệ.");
  }
  return maxBytes;
}

async function* giaiMaMedia(response, file, maxBytes, signal) {
  const { body, headers, status, ok } = response;
  if (!ok || !body) {
    await body?.cancel();
    throw new Error(`Tải media E2EE thất bại (HTTP ${status}).`);
  }
  const limit = maxBytes + 26;
  if (Number(headers.get("content-length")) > limit) {
    await body.cancel();
    throw loiQuaTai();
  }
  const keys = Buffer.from(
    hkdfSync("sha256", file.mediaKey, Buffer.alloc(0), khoaMedia[file.mediaType], 112),
  );
  const iv = keys.subarray(0, 16);
  const decipher = createDecipheriv("aes-256-cbc", keys.subarray(16, 48), iv);
  const mac = createHmac("sha256", keys.subarray(48, 80)).update(iv);
  const hashMa = createHash("sha256");
  const hashRo = createHash("sha256");
  // Giữ tối đa 10 byte đuôi để tách HMAC mà không sao chép cả chunk.
  const tail = Buffer.alloc(10);
  let tailLength = 0;
  let length = 0;
  let size = 0;

  function kiemTraRo(bytes) {
    size += bytes.length;
    if (size > maxBytes) throw loiQuaTai();
    hashRo.update(bytes);
    return bytes;
  }

  function giaiDoan(bytes) {
    mac.update(bytes);
    return decipher.update(bytes);
  }

  for await (const chunk of body) {
    signal.throwIfAborted();
    length += chunk.byteLength;
    if (length > limit) throw loiQuaTai();
    hashMa.update(chunk);
    const bodyLength = Math.max(0, tailLength + chunk.byteLength - tail.length);
    const fromTail = Math.min(bodyLength, tailLength);
    const fromChunk = bodyLength - fromTail;
    if (fromTail) {
      const plain = giaiDoan(tail.subarray(0, fromTail));
      if (plain.length) yield kiemTraRo(plain);
    }
    if (fromChunk) {
      const plain = giaiDoan(chunk.subarray(0, fromChunk));
      if (plain.length) yield kiemTraRo(plain);
    }
    if (fromTail && fromTail < tailLength) tail.copyWithin(0, fromTail, tailLength);
    tailLength -= fromTail;
    tail.set(chunk.subarray(fromChunk), tailLength);
    tailLength += chunk.byteLength - fromChunk;
  }
  if (length < 26 || length % 16 !== 10)
    throw new Error("Kích thước media mã hóa không hợp lệ.");
  if (!timingSafeEqual(hashMa.digest(), file.fileEncSha256))
    throw new Error("SHA-256 của media mã hóa không khớp.");
  if (!timingSafeEqual(mac.digest().subarray(0, 10), tail))
    throw new Error("HMAC media E2EE không khớp.");
  const final = kiemTraRo(decipher.final());
  if (!timingSafeEqual(hashRo.digest(), file.fileSha256))
    throw new Error("SHA-256 của media đã giải mã không khớp.");
  if (final.length) yield final;
}

module.exports = { byteMediaToiDa, gioiHanTai, giaiMaMedia };
