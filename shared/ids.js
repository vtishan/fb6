function docOTID(value) {
  if (typeof value === "number" && !Number.isSafeInteger(value)) return null;
  return /^[1-9]\d{0,19}$/.test(String(value ?? "")) ? String(value) : null;
}

module.exports = { docOTID };
