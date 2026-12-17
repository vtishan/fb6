function laAdapter(adapter, tenHam) {
  return adapter && typeof adapter === "object" &&
    [tenHam, tenHam + "E2EE", tenHam + "Group"].some((ten) => typeof adapter[ten] === "function");
}

function goiAdapter(adapter, tenHam, args, options, viTriCallback, thongBaoHuy) {
  if (options.isE2EE && typeof adapter[tenHam + "E2EE"] === "function") tenHam += "E2EE";
  else if (options.isGroup && typeof adapter[tenHam + "Group"] === "function") tenHam += "Group";
  const goi = adapter[tenHam];
  if (typeof goi !== "function") throw new TypeError(`api.${tenHam} phải là một hàm.`);
  const { signal } = options;
  const callbackMode = options.callback ?? (goi.length > viTriCallback && goi.constructor.name !== "AsyncFunction");
  const { promise, resolve, reject } = Promise.withResolvers();
  const khiHuy = () => reject(signal.reason ?? Object.assign(new Error(thongBaoHuy), { name: "AbortError" }));
  signal?.addEventListener("abort", khiHuy, { once: true });
  if (callbackMode) {
    args.splice(viTriCallback, 0, (...phanHoi) => {
      const [loi, ketQua] = phanHoi;
      if (phanHoi.length === 1 && !(loi instanceof Error) && typeof loi?.message !== "string") resolve(loi);
      else if (loi) reject(loi);
      else resolve(ketQua);
    });
  }
  try {
    const ketQua = goi.apply(adapter, args);
    if (ketQua?.then) Promise.resolve(ketQua).then(resolve, reject);
    else if (ketQua !== undefined) resolve(ketQua);
  } catch (loi) {
    reject(loi);
  }
  return promise.finally(() => signal?.removeEventListener("abort", khiHuy));
}

module.exports = { laAdapter, goiAdapter };
