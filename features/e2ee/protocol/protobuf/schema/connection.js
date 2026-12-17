const { kieuTin } = require("./definitions");

const kieuKetNoi = {
  AppVersion: kieuTin({
    primary: [1, "uint32"],
    secondary: [2, "uint32"],
    tertiary: [3, "uint32"],
  }),
  UserAgent: kieuTin({
    platform: [1, "uint32"],
    appVersion: [2, "AppVersion"],
    mcc: [3, "string"],
    mnc: [4, "string"],
    osVersion: [5, "string"],
    manufacturer: [6, "string"],
    device: [7, "string"],
    osBuildNumber: [8, "string"],
    releaseChannel: [10, "uint32"],
    localeLanguage: [11, "string"],
    localeCountry: [12, "string"],
  }),
  ClientPayload: kieuTin({
    username: [1, "uint64"],
    passive: [3, "bool"],
    userAgent: [5, "UserAgent"],
    connectType: [12, "uint32"],
    connectReason: [13, "uint32"],
    device: [18, "uint32"],
    product: [20, "uint32"],
    fbCat: [21, "bytes"],
    fbUserAgent: [22, "bytes"],
    pull: [33, "bool"],
  }),
  HandshakeHello: kieuTin({
    ephemeral: [1, "bytes"],
    static: [2, "bytes"],
    payload: [3, "bytes"],
  }),
  HandshakeFinish: kieuTin({ static: [1, "bytes"], payload: [2, "bytes"] }),
  Handshake: kieuTin({
    clientHello: [2, "HandshakeHello"],
    serverHello: [3, "HandshakeHello"],
    clientFinish: [4, "HandshakeFinish"],
  }),
  CertChain: kieuTin({ leaf: [1, "Certificate"], intermediate: [2, "Certificate"] }),
  Certificate: kieuTin({ details: [1, "bytes"], signature: [2, "bytes"] }),
  CertificateDetails: kieuTin({
    serial: [1, "uint32"],
    issuerSerial: [2, "uint32"],
    key: [3, "bytes"],
    notBefore: [4, "uint64"],
    notAfter: [5, "uint64"],
  }),
};

module.exports = { kieuKetNoi };
