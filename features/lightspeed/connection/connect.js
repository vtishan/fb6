const { layThamSo } = require("./config");
const { moLightspeed } = require("./socket");

async function chuanBiLightspeed({
  cookie,
  trang,
  khiCoTin,
  khoiDongIgnition,
  options,
  taoSocket,
  khoHopThu,
  daCongBo,
}) {
  const thamSo = await layThamSo(cookie, options, trang);
  const boHuy = new AbortController();
  const signal = AbortSignal.any([options.signal, boHuy.signal]);
  const appID = String(trang.get("ServerAppID")?.app_id ?? thamSo["x-dgw-appid"]);
  const locale = trang.get("IntlCurrentLocale")?.code;
  const syncParams = trang.get("LSPlatformMessengerSyncParams")?.e2ee;
  const mailboxSyncParams = trang.get("LSPlatformMessengerSyncParams")?.mailbox;
  const fallbackParams = JSON.stringify(locale ? { locale } : {});
  const metadataE2EE = {
    appID,
    syncParams: typeof syncParams === "string" ? syncParams : fallbackParams,
    mailboxSyncParams: typeof mailboxSyncParams === "string" ? mailboxSyncParams : "{}",
    onError: options.onError,
  };
  let ignition;
  return {
    async mo() {
      const phien = await moLightspeed(
        cookie, thamSo, taoSocket, khiCoTin, options, khoHopThu, daCongBo, metadataE2EE,
      );
      if (khoiDongIgnition) {
        ignition ??= Promise.resolve(daCongBo).then(() => {
          if (!signal.aborted) return khoiDongIgnition(thamSo, signal);
        }).catch((loi) => {
          if (!signal.aborted) options.onError(loi);
        });
      }
      return phien;
    },
    close() {
      boHuy.abort();
      return ignition;
    },
  };
}

module.exports = { chuanBiLightspeed, moLightspeed };
