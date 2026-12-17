function docJson(giaTri) {
  if (typeof giaTri !== "string") return giaTri;
  try {
    const raw = giaTri.trim();
    if (!/(?:^|[:,\[])\s*-?\d{16,}(?=\s*(?:[,\]}]|$))/.test(raw)) return JSON.parse(raw);
    return JSON.parse(raw, (_key, value, context) => {
      if (typeof value === "number" && !Number.isSafeInteger(value) && /^-?\d+$/.test(context.source)) {
        return context.source;
      }
      return value;
    });
  } catch {
    return null;
  }
}

function soDuong(giaTri) {
  const so = Number(giaTri);
  return Number.isSafeInteger(so) && so > 0 ? so : null;
}

function xemByte(bytes) {
  return Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function maHoaSo(so, co) {
  const bytes = Buffer.allocUnsafe(co);
  bytes.writeUIntBE(so, 0, co);
  return bytes;
}

function doiHoacHuy(tacVu, signal, giaTriHuy) {
  if (!tacVu?.then) return tacVu;
  const { promise, resolve } = Promise.withResolvers();
  const huy = () => resolve(giaTriHuy);
  if (signal.aborted) huy();
  else signal.addEventListener("abort", huy, { once: true });
  return Promise.race([promise, tacVu]).finally(() => signal.removeEventListener("abort", huy));
}

module.exports = { docJson, soDuong, xemByte, maHoaSo, doiHoacHuy };
