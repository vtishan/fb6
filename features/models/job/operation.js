function kiemTraSignal(signal) {
  if (signal == null) return undefined;
  if (typeof signal.throwIfAborted !== "function" || typeof signal.addEventListener !== "function") {
    throw new TypeError("signal phải là một AbortSignal.");
  }
  signal.throwIfAborted();
  return signal;
}

function voiCallback(promise, callback, choCallback = false) {
  if (typeof callback !== "function") return promise;
  const daGoi = promise.then(async (ketQua) => {
    await callback(null, ketQua);
    return ketQua;
  }, async (loi) => {
    await callback(loi);
    throw loi;
  });
  daGoi.catch(() => {});
  return choCallback ? daGoi : promise;
}

module.exports = { kiemTraSignal, voiCallback };
