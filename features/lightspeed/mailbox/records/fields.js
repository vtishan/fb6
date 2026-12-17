const folderTheoParent = new Map([
  ["0", "INBOX"],
  ["-1", "PENDING"],
  ["-2", "OTHER"],
  ["-3", "SPAM"],
  ["-4", "HIDDEN"],
  ["-10", "ARCHIVED"],
  ["-15", "RESTRICTED"],
  ["-100", "SECURE_INBOX"],
  ["-101", "SECURE_PENDING"],
  ["-102", "SECURE_OTHER"],
  ["-103", "SECURE_SPAM"],
  ["-110", "SECURE_ARCHIVED"],
]);

function laChuoi(value) {
  if (value === null || typeof value === "string") return value;
}

function soHoacNull(value) {
  if (value === null) return null;
  if (typeof value !== "number" && !/^-?\d+$/.test(value)) return;
  const so = Number(value);
  if (Number.isSafeInteger(so)) return so;
}

function laBoolean(value) {
  if (typeof value === "boolean") return value;
}

function textSo(value) {
  if (value === null) return null;
  if (soHoacNull(value) != null) return String(value);
}

function maHoacNull(value) {
  if (typeof value === "string" && /^\d+$/.test(value)) return value;
  return textSo(value);
}

function mauHex(value) {
  if (value === null) return null;
  if (/^-?\d+$/.test(String(value))) return (BigInt(value) & 0xffffffn).toString(16).padStart(6, "0");
  return laChuoi(value);
}

module.exports = { folderTheoParent, laChuoi, soHoacNull, laBoolean, textSo, maHoacNull, mauHex };
