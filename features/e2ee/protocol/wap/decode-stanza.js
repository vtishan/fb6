const { inflateSync } = require("node:zlib");
const { single, double } = require("./token-dictionary.json");
const { sauToiDa, kichThuocToiDa, kyTuNibble, kyTuHex } = require("./constants");

function docStanza(frame, maxBytes = kichThuocToiDa, doByte) {
  if (!frame.length) throw new Error("Header stanza WAP không hợp lệ.");
  const body =
    frame[0] & 2
      ? inflateSync(frame.subarray(1), { maxOutputLength: maxBytes })
      : frame.subarray(1);
  if (body.length > maxBytes) throw new Error("Stanza WAP vượt giới hạn kích thước.");
  doByte?.(body.length);
  let viTri = 0;
  function tien(soByte) {
    const dau = viTri;
    viTri += soByte;
    if (viTri > body.length) throw new Error("Stanza WAP bị cắt ngắn.");
    return dau;
  }
  const bytes = (soByte) => body.subarray(tien(soByte), viTri);
  const uint = (soByte) => body.readUIntBE(tien(soByte), soByte);
  function listSize(token) {
    if (token === 248 || token === 249) return uint(token - 247);
    throw new Error("Token danh sách WAP không hợp lệ.");
  }
  function text(depth, nullable = false) {
    const value = read(true, depth + 1);
    if (typeof value === "string" || (value === null && nullable)) return value;
    throw new Error("Stanza WAP thiếu giá trị chuỗi.");
  }
  function packed(alphabet) {
    const length = uint(1);
    const data = bytes(length & 127);
    let value = "";
    for (let i = 0; i < data.length; i++) {
      const high = alphabet[data[i] >>> 4];
      const low = alphabet[data[i] & 15];
      const coDuoi = !(length & 128) || i !== data.length - 1;
      if (!high || (coDuoi && !low)) throw new Error("Giá trị nibble WAP không hợp lệ.");
      value += high + (coDuoi ? low : "");
    }
    return value;
  }

  function read(asText, depth) {
    if (depth > sauToiDa) throw new Error("Stanza WAP vượt giới hạn lồng nhau.");
    const token = uint(1);
    if (token === 0) return null;
    if (token <= single.length) return single[token - 1];
    if (token >= 236 && token <= 239) return double[token - 236][uint(1)];
    if (token === 248 || token === 249) {
      if (asText) throw new Error("Giá trị thuộc tính WAP không hợp lệ.");
      const count = listSize(token);
      const children = [];
      for (let i = 0; i < count; i++) children.push(node(depth + 1));
      return children;
    }
    if (token === 250) {
      const user = text(depth, true);
      const domain = text(depth);
      return user == null ? domain : `${user}@${domain}`;
    }
    if (token === 246 || token === 245) {
      const user = text(depth);
      const device = uint(2);
      const integrator = token === 245 ? uint(2) : null;
      const domain = text(depth);
      return integrator == null
        ? `${user}:${device}@${domain}`
        : `${integrator}-${user}:${device}@interop`;
    }
    if (token === 247) {
      const kind = uint(1);
      const device = uint(1);
      const user = text(depth);
      const domain = { 0: "s.whatsapp.net", 1: "lid", 128: "hosted", 129: "hosted.lid" }[kind];
      if (!domain) throw new Error("Miền JID WAP không hợp lệ.");
      return `${user}${device ? `:${device}` : ""}@${domain}`;
    }
    if (token === 255 || token === 251) return packed(token === 255 ? kyTuNibble : kyTuHex);
    if (token === 252 || token === 253 || token === 254) {
      const data = bytes(token === 252 ? uint(1) : token === 253 ? uint(3) & 0xfffff : uint(4));
      return asText ? data.toString("utf8") : data;
    }
    throw new Error(`Token WAP không hợp lệ (${token}).`);
  }

  function node(depth) {
    const size = listSize(uint(1));
    if (!size) throw new Error("Stanza WAP rỗng.");
    const tag = text(depth);
    const attrs = Object.create(null);
    for (let left = size - 1; left > 1; left -= 2) attrs[text(depth)] = text(depth);
    const content = size % 2 === 0 ? read(false, depth + 1) : null;
    return {
      tag,
      attrs,
      content: typeof content === "string" ? Buffer.from(content) : content,
    };
  }

  const result = node(0);
  if (viTri !== body.length) throw new Error("Stanza WAP chứa byte dư.");
  return result;
}

module.exports = { docStanza };
