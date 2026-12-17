const { readdirSync } = require("node:fs");
const { basename, extname, join } = require("node:path");
const { AsyncLocalStorage } = require("node:async_hooks");
const { setTimeout: doi } = require("node:timers/promises");
const { chuanHoaCookie, docCookie, taiTrangMessenger, taoHttpMessenger } = require("./shared/page");
const { taoKhoSocket } = require("./shared/socket");
const { taoGhepSuKien } = require("./shared/events/merge/queue");
const { chuanBiLightspeed } = require("./features/lightspeed/connection/connect");
const { batIgnition } = require("./features/e2ee/connection/ignition/subscriptions");
const { ghiTinE2EE } = require("./features/models/e2ee/session/messages");
const { giuKhoHopThu } = require("./features/models/mailbox");

const thuMucJob = join(__dirname, "features", "job");
const cacPhien = new Set();
const nguCanhTin = new AsyncLocalStorage();

function napJob(context) {
  const api = {};
  const cacTep = readdirSync(thuMucJob, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const tep of cacTep) {
    if (!tep.isFile() || extname(tep.name) !== ".js") continue;
    const taoJob = require(join(thuMucJob, tep.name));
    if (typeof taoJob !== "function") throw new TypeError(`Job ${tep.name} phải export một hàm nhận context.`);
    const job = taoJob(context);
    if (typeof job !== "function") throw new TypeError(`Job ${tep.name} phải trả về một hàm.`);
    Object.defineProperty(api, basename(tep.name, ".js"), {
      value: job, enumerable: true, writable: true, configurable: true,
    });
  }
  return api;
}

function layPhienMacDinh() {
  const phien = nguCanhTin.getStore();
  if (phien) return phien;
  if (cacPhien.size > 1) throw new Error("Có nhiều phiên Messenger. Hãy gọi API của listener tương ứng.");
  return cacPhien.values().next().value;
}

const api = Object.freeze(napJob({ layPhien: layPhienMacDinh, choPhepAdapter: true }));

async function chayLai(nhanh, mo, {
  signal, onError, reconnect = true, reconnectDelayMs = 1_000, maxReconnectAttempts = 5,
}) {
  for (; ;) {
    let loiCuoi;
    const { phien } = nhanh;
    try {
      if (!signal.aborted) await phien.chay();
      return;
    } catch (loi) {
      if (signal.aborted || loi.closeCode === 1000) return;
      loiCuoi = loi;
      onError(loi);
    } finally {
      nhanh.phien = undefined;
      await phien.close();
    }
    if (!reconnect) throw loiCuoi;
    for (let i = 0; i < maxReconnectAttempts; i++) {
      try {
        await doi(Math.min(30_000, reconnectDelayMs * 2 ** i), undefined, { signal });
        nhanh.phien = await mo(loiCuoi);
        break;
      } catch (loi) {
        if (signal.aborted) return;
        loiCuoi = loi;
        onError(loi);
      }
    }
    if (!nhanh.phien) throw loiCuoi;
  }
}

async function moNhanh(chuanBi, thamSo) {
  const { mo, close, traCuu } = await chuanBi(thamSo);
  try {
    const nhanh = { phien: await mo(), traCuu };
    nhanh.closed = chayLai(nhanh, mo, thamSo.options).finally(() => {
      nhanh.traCuu = undefined;
      return close?.();
    });
    nhanh.closed.catch(() => { });
    return nhanh;
  } catch (loi) {
    await close?.();
    throw loi;
  }
}

async function listen(chuoiCookie, khiCoTin = console.dir, options = {}) {
  const callbackStyle = typeof khiCoTin === "function" && khiCoTin.length >= 2;
  if (typeof khiCoTin !== "function") throw new TypeError("khiCoTin phải là hàm.");
  const cookie = chuanHoaCookie(chuoiCookie);
  const boHuy = new AbortController();
  const signal = options.signal ? AbortSignal.any([options.signal, boHuy.signal]) : boHuy.signal;
  const close = () => boHuy.abort();
  const tuyChon = { onError: (loi) => console.error(loi.message), ...options, signal };
  if (options.userInfoTtlMs != null && (!Number.isSafeInteger(options.userInfoTtlMs) || options.userInfoTtlMs < 0)) {
    throw new TypeError("userInfoTtlMs phải là số nguyên không âm.");
  }
  const daCongBo = Promise.withResolvers();
  const traCuu = { e2eeThreads: new Map(), e2eeMessages: new Map() };
  let sanSang = false;
  const phat = (tin) => {
    if (signal.aborted) return;
    ghiTinE2EE(traCuu, tin);
    return nguCanhTin.run(phien, () => callbackStyle ? khiCoTin(null, tin) : khiCoTin(tin));
  };
  const delta = (tin) => sanSang ? phat(tin) : daCongBo.promise.then(() => phat(tin));
  const { WebSocket: Socket = globalThis.WebSocket } = options;
  const { mo: taoSocket, close: dongSocket } = taoKhoSocket(Socket, signal);
  const cacNhanh = [];
  let phien, khoDaMo;
  async function donDep() {
    close();
    traCuu.e2eeMessages.clear();
    cacPhien.delete(phien);
    daCongBo.resolve();
    try {
      await Promise.allSettled(cacNhanh.map(async (nhanh) => (await nhanh).closed));
      await dongSocket();
    } finally {
      khoDaMo?.release();
      process.removeListener("SIGINT", close);
    }
  }

  process.once("SIGINT", close);
  try {
    signal.throwIfAborted();
    const trang = await taiTrangMessenger(cookie, tuyChon);
    const userID = docCookie(cookie);
    const httpMessenger = taoHttpMessenger(cookie, trang, tuyChon);
    khoDaMo = giuKhoHopThu(userID, options.mailboxDbPath);
    const { kho: khoHopThu } = khoDaMo;
    let lightspeed, e2ee;
    phien = {
      signal,
      userID, httpMessenger, khoHopThu, userInfoTtlMs: options.userInfoTtlMs,
      ...traCuu,
      get lightspeed() { return lightspeed?.phien?.tacVu; },
      get daDongBoHopThu() { return lightspeed?.phien?.daDongBo; },
      get e2ee() { return e2ee?.phien?.phat; },
      get traCuuE2EE() { return e2ee?.traCuu; },
    };
    const { chuanBiE2EE } = require("./features/e2ee/connection/session/listener");
    const { nhan, nhanTacGia, khoiDong } = taoGhepSuKien(khoHopThu, userID, signal, delta, tuyChon.onError);
    const khoiDongIgnition = (thamSo, signalIgnition) => batIgnition({
      cookie, trang, userID, httpMessenger, thamSo, taoSocket,
      options: { ...tuyChon, signal: signalIgnition },
      khoHopThu, nhanSuKien: nhan, nhanTacGia,
    });
    const thamSo = {
      cookie, trang, phienMessenger: phien, khiCoTin: nhan, options: tuyChon, taoSocket, khoHopThu,
      daCongBo: daCongBo.promise, khoiDongIgnition,
    };
    cacNhanh.push(...[chuanBiLightspeed, chuanBiE2EE].map((chuanBi) => moNhanh(chuanBi, thamSo)));
    [lightspeed, e2ee] = await Promise.all(cacNhanh);
    signal.throwIfAborted();
    phien.coLightspeed = Boolean(lightspeed.phien?.tacVu);
    const listenerApi = napJob({ layPhien: () => phien, choPhepAdapter: false });
    cacPhien.add(phien);
    const closed = Promise.all([lightspeed.closed, e2ee.closed].map((nhanh) => nhanh.then(close)))
      .finally(donDep).then(() => { });
    closed.catch(() => { });
    try {
      if (!callbackStyle) {
        const tacVu = phat({ type: "api", api: listenerApi });
        if (tacVu?.then) Promise.resolve(tacVu).catch(tuyChon.onError);
      }
    } catch (loi) {
      tuyChon.onError(loi);
    } finally {
      sanSang = true;
      daCongBo.resolve();
      khoiDong();
    }
    return { close, closed, api: listenerApi };
  } catch (loi) {
    await donDep();
    throw loi;
  }
}

module.exports = { listen, api };
