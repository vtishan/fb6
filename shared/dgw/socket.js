const { taoPhienSocket, taoKeepAlive } = require("../socket");
const { loaiKhung } = require("./frames");

const urlDgw = "wss://gateway.facebook.com/ws/lightspeed";
const khungThamDo = Uint8Array.of(loaiKhung.thamDo);

function moPhienDgw(cookie, thamSo, taoSocket, signal, timeout, khiHetHan) {
  const url = new URL(urlDgw);
  url.search = new URLSearchParams(thamSo);
  const socket = taoSocket(url, { Cookie: cookie });
  return { socket, phien: taoPhienSocket(socket, signal, timeout, khiHetHan) };
}

function taoHeartbeatDgw(gui, { khiHetHan, khiLoi, coTheGui = () => true, batDauKhiNhan = false }) {
  let keepAlive;

  function mo() {
    if (keepAlive) return keepAlive.nhan();
    keepAlive = taoKeepAlive(() => coTheGui() ? gui(khungThamDo) : false, khiHetHan, khiLoi);
  }

  return {
    mo,
    nhan(bytes) {
      if (keepAlive) keepAlive.nhan();
      else if (batDauKhiNhan) mo();
      if (bytes.length === 1 && bytes[0] === loaiKhung.thamDo) gui(khungThamDo);
    },
    close: () => keepAlive?.close(),
  };
}

module.exports = { moPhienDgw, taoHeartbeatDgw };
