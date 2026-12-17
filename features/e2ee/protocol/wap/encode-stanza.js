const { single, double } = require("./token-dictionary.json");
const { sauToiDa } = require("./constants");
const { mauJidMessenger } = require("./stanza");

const tokens = new Map(single.map((value, index) => [value, index + 1]));
for (const [dictionary, values] of double.entries()) {
  for (const [index, value] of values.entries()) {
    if (!tokens.has(value)) tokens.set(value, ((236 + dictionary) << 8) | index);
  }
}
const truongJid = new Set(["from", "to", "participant", "recipient", "jid"]);

function maHoaStanza(stanza) {
  let buffer = Buffer.allocUnsafe(256);
  let offset = 1;
  buffer[0] = 0;

  function duCho(length) {
    const end = offset + length;
    if (end <= buffer.length) return;
    const next = Buffer.allocUnsafe(Math.max(end, buffer.length * 2));
    buffer.copy(next, 0, 0, offset);
    buffer = next;
  }

  function uint(value, length = 1) {
    duCho(length);
    offset = buffer.writeUIntBE(value, offset, length);
  }

  function list(length) {
    if (length > 0xffff) throw new Error("Danh sách WAP quá dài.");
    if (length < 256) uint((248 << 8) | length, 2);
    else uint((249 << 16) | length, 3);
  }
  function binary(value) {
    const chuoi = typeof value === "string";
    const co = chuoi ? Buffer.byteLength(value) : value.length;
    const coDai = co < 256 ? 1 : co < 0x100000 ? 3 : 4;
    uint(coDai === 1 ? 252 : coDai === 3 ? 253 : 254);
    uint(co, coDai);
    duCho(co);
    if (chuoi) offset += buffer.write(value, offset, co, "utf8");
    else {
      buffer.set(value, offset);
      offset += co;
    }
  }
  function text(value) {
    const token = tokens.get(value);
    if (token) uint(token, token > 255 ? 2 : 1);
    else binary(value);
  }
  function address(value) {
    const messenger = mauJidMessenger.exec(value);
    if (messenger) {
      const device = Number(messenger[2] ?? 0);
      if (device > 0xffff) throw new Error("Mã thiết bị JID WAP không hợp lệ.");
      uint(246);
      text(messenger[1]);
      uint(device, 2);
      return text("msgr");
    }
    const separator = value.indexOf("@");
    uint(250);
    if (separator < 0) uint(0);
    else text(value.slice(0, separator));
    text(value.slice(separator + 1));
  }
  function node({ tag, attrs = {}, content = null }, depth) {
    if (depth > sauToiDa) throw new Error("Stanza WAP vượt giới hạn lồng nhau.");
    const pairs = Object.entries(attrs);
    list(1 + pairs.length * 2 + Number(content != null));
    text(tag);
    for (const [key, value] of pairs) {
      text(key);
      if (truongJid.has(key)) address(value);
      else text(value);
    }
    if (Array.isArray(content)) {
      list(content.length);
      for (const child of content) node(child, depth + 1);
    } else if (content != null) {
      if (!(content instanceof Uint8Array))
        throw new TypeError("Nội dung WAP phải là byte hoặc danh sách stanza.");
      binary(content);
    }
  }
  node(stanza, 0);
  return buffer.subarray(0, offset);
}

module.exports = { maHoaStanza };
