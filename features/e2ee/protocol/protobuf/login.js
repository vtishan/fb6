const { wire } = require("./wire");

const ClientPayload = wire.lookupType("ClientPayload");

function maHoaDangNhap(
  cauHinh,
  thietBi,
  {
    userAgent = globalThis.navigator?.userAgent ?? "Node.js",
    deviceName = "Node.js",
    platformName = process.platform,
    osVersion = "",
  } = {},
) {
  if (BigInt(cauHinh.userId) > 0xffffffffffffffffn || cauHinh.revision > 0xffffffff) {
    throw new Error("USER_ID hoặc client_revision vượt giới hạn của ClientPayload.");
  }
  const noiDung = ClientPayload.fromObject({
    username: cauHinh.userId,
    device: thietBi.wa_device_id,
    passive: false,
    pull: true,
    connectType: 1, // WIFI_UNKNOWN
    connectReason: 1, // USER_ACTIVATED
    product: 1, // MESSENGER
    fbCat: Buffer.from(cauHinh.cat, "utf8"),
    fbUserAgent: Buffer.from(userAgent, "utf8"),
    userAgent: {
      platform: 32, // BLUE_WEB
      releaseChannel: 0, // RELEASE
      appVersion: { primary: 302, secondary: 0, tertiary: cauHinh.revision },
      manufacturer: platformName,
      device: deviceName,
      osVersion,
      osBuildNumber: osVersion,
      mcc: "000",
      mnc: "000",
      localeLanguage: "en",
      localeCountry: "en",
    },
  });
  return ClientPayload.encode(noiDung).finish();
}

module.exports = { maHoaDangNhap };
