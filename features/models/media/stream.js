const { Readable } = require("node:stream");

/** Chuyển Buffer, Uint8Array hoặc chuỗi base64 thành stream FCA-compatible. */
function bufferToStream(value, filename = "file.bin") {
  if (typeof filename !== "string" || !filename.trim()) throw new TypeError("filename không được rỗng.");
  let buffer;
  if (Buffer.isBuffer(value)) buffer = value;
  else if (value instanceof Uint8Array) buffer = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  else if (typeof value === "string") buffer = Buffer.from(value, "base64");
  else throw new TypeError("value phải là Buffer, Uint8Array hoặc chuỗi base64.");
  const stream = Readable.from([buffer]);
  stream.path = filename;
  return stream;
}

module.exports = { bufferToStream };
