const { randomUUID } = require("node:crypto");
const { chuanHoaCookie, docCookie, taiTrangMessenger } = require("../../../shared/page");
const { docJson } = require("../../../shared/data");

async function layThamSo(cookie, options = {}, trang) {
  let { dgwWebConfig, mqttWebDeviceId: maMqtt, regionHint, deviceId } = options;
  const { serviceTier = "prod", loggingId = randomUUID() } = options;
  cookie = chuanHoaCookie(cookie);
  const cUser = docCookie(cookie);

  if (dgwWebConfig == null && maMqtt == null && deviceId == null) {
    const cauHinh = trang ?? await taiTrangMessenger(cookie, options);
    dgwWebConfig = cauHinh.get("DGWWebConfig");
    maMqtt = cauHinh.get("MqttWebDeviceID")?.clientID;
    regionHint ??= cauHinh.get("WmiMessagingRegion")?.regionNullable;
    if (!dgwWebConfig || typeof maMqtt !== "string" || !maMqtt) {
      throw new Error("HTML thiếu DGWWebConfig hoặc MqttWebDeviceID.clientID.");
    }
    if (dgwWebConfig.fbId !== cUser) {
      throw new Error("DGWWebConfig.fbId trong HTML không khớp với c_user trong cookie.");
    }
  }

  const {
    appId = "2220391788200892",
    appVersion = "0",
    fbId,
  } = dgwWebConfig ?? {};
  if (cUser && fbId && String(fbId) !== "0" && String(fbId) !== cUser) {
    throw new Error("DGWWebConfig.fbId không khớp với c_user trong cookie.");
  }
  const userId = fbId && fbId !== "0" ? fbId : cUser;
  deviceId ??= maMqtt;
  if (deviceId == null) {
    const mLs = docCookie(cookie, "m_ls");
    if (mLs) {
      try {
        const trangThai = docJson(mLs.startsWith("{") ? mLs : decodeURIComponent(mLs));
        const theoTaiKhoan = userId == null ? undefined : trangThai?.[userId]?.d;
        deviceId = [theoTaiKhoan, trangThai?.d].find((id) => typeof id === "string" && id);
      } catch {
        // Cookie m_ls có thể chứa mã URL không hợp lệ.
      }
    }
  }

  return {
    "x-dgw-appid": appId,
    "x-dgw-appversion": appVersion,
    "x-dgw-authtype": "1:0",
    "x-dgw-version": "5",
    "x-dgw-uuid": userId,
    "x-dgw-tier": serviceTier ?? "prod",
    ...(loggingId != null && { "x-dgw-loggingid": loggingId }),
    ...(regionHint != null && regionHint !== "" && { "x-dgw-regionhint": regionHint }),
    ...(deviceId != null && { "x-dgw-deviceid": deviceId }),
  };
}

module.exports = { layThamSo };
