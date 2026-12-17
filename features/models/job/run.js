const { laAdapter, goiAdapter } = require("./adapter");
const { kiemTraSignal, voiCallback } = require("./operation");

function taoJob(context, tenHam, soThamSo, chay) {
  return function (...thamSo) {
    const dau = thamSo[0];
    const adapter = context.choPhepAdapter && dau && typeof dau === "object" &&
      (laAdapter(dau, tenHam) || typeof dau.guiTacVu === "function") ? thamSo.shift() : null;
    const args = thamSo.splice(0, soThamSo);
    let [options, callback] = thamSo;
    if (typeof options === "function") {
      callback = options;
      options = undefined;
    }
    const promise = Promise.try(() => {
      options ??= {};
      if (typeof options !== "object" || Array.isArray(options)) {
        throw new TypeError("options phải là object.");
      }
      const phien = adapter ? null : context.layPhien();
      const signal = kiemTraSignal(options.signal);
      const signalPhien = phien?.signal;
      const signalJob = signal && signalPhien ? AbortSignal.any([signal, signalPhien]) : signal ?? signalPhien;
      signalJob?.throwIfAborted();
      return chay({ phien, adapter, options, signal: signalJob }, ...args);
    });
    return voiCallback(promise, callback);
  };
}

function goiJobAdapter(adapter, tenHam, args, options) {
  return goiAdapter(adapter, tenHam, [...args, options], options, args.length, "Tác vụ Messenger đã bị hủy.");
}

module.exports = { taoJob, goiJobAdapter };
