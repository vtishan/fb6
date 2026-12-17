const { parse } = require("protobufjs");
const { docJson } = require("../../../../shared/data");
const { docKhungNhan, loaiKhung, taoKhungGui } = require("../../../../shared/dgw/frames");
const { moPhienDgw, taoHeartbeatDgw } = require("../../../../shared/dgw/socket");

// FaceBook.zip, FaceBook/server/mqtt/ignition.js.
const databaseIgnition = 239;
const phanHoi = parse(`syntax = "proto2";

  message Response {
    repeated Operation operations = 2;
  }

  message Operation {
    optional Marker subscribe = 1;
    optional Marker resnapshot = 2;
    optional Delta delta = 3;
    optional Marker failure = 5;
  }

  message Marker {
    optional int32 groupId = 1;
  }

  message Delta {
    optional int32 groupId = 1;
    optional string delta = 2;
  }
`).root.lookupType("Response");
function docPhanHoiIgnition(goi) {
  return typeof goi?.payload === "string"
    ? phanHoi.decode(Buffer.from(goi.payload, "base64")).operations
    : [];
}

function moSocketIgnition({
  cookie,
  thamSo,
  taoSocket,
  options,
  requestID,
  appID,
  deviceID,
  payload,
  nhanDelta,
  xoaCursor,
}) {
  const { signal } = options;
  const done = Promise.withResolvers();
  let loiDong;
  const baoLoi = (loi) => {
    loiDong ??= loi;
    phien.close(4000);
  };
  const { socket, phien } = moPhienDgw(
    cookie, { ...thamSo, "x-dgw-deviceid": deviceID }, taoSocket, signal, 15_000,
    () => baoLoi(new Error("Hết thời gian đăng ký Ignition E2EE.")),
  );
  const heartbeat = taoHeartbeatDgw(phien.gui, {
    khiHetHan: () => baoLoi(new Error("Không nhận được pong Ignition E2EE.")),
    khiLoi: baoLoi,
  });
  const docKhung = docKhungNhan(
    socket,
    phien.gui,
    (luong, json) => {
      if (luong !== 0) return;
      const goi = docJson(json);
      if (!goi || (goi.error_code != null && String(goi.error_code) !== "0")) {
        throw new Error("Messenger từ chối đăng ký Ignition E2EE.");
      }
      for (const action of docPhanHoiIgnition(goi)) {
        if (action.resnapshot?.groupId === databaseIgnition) {
          xoaCursor();
          throw new Error("Messenger yêu cầu lấy lại cursor Ignition E2EE.");
        }
        if (action.failure?.groupId === databaseIgnition) {
          throw new Error("Đồng bộ Ignition E2EE thất bại.");
        }
        if (action.subscribe?.groupId === databaseIgnition) phien.sanSang();
        if (action.delta?.groupId === databaseIgnition) nhanDelta(action.delta.delta);
      }
    },
    (luong) => {
      if (luong === 0) baoLoi(new Error("Messenger đã đóng luồng Ignition E2EE."));
    },
  );
  let daGui = false;
  phien.nghe({
    mo: heartbeat.mo,
    doc(bytes) {
      if (!bytes.length) return;
      heartbeat.nhan(bytes);
      if (!daGui && bytes[0] === loaiKhung.phanHoi) {
        daGui = true;
        phien.gui(taoKhungGui(appID, 0, 2, payload, requestID, deviceID));
      }
      docKhung(bytes);
    },
    huy: phien.close,
    loiSocket: () => baoLoi(new Error("Kết nối Ignition E2EE gặp lỗi.")),
    loiXuLy: baoLoi,
    dong() {
      heartbeat.close();
      phien.dung(loiDong ?? signal.reason ?? new Error("Ignition E2EE đã ngắt kết nối."));
      done.resolve();
    },
  });
  return {
    ready: phien.promise,
    closed: done.promise,
    close: phien.close,
    error: () => loiDong,
  };
}

module.exports = { databaseIgnition, moSocketIgnition, docPhanHoiIgnition };
