const { setTimeout: doi } = require("node:timers/promises");
const { docJson } = require("../../../../shared/data");
const { taoGhepSuKien } = require("../../../../shared/events/merge/queue");
const { boSungTacGia } = require("../../../../shared/events/merge/content");
const { docDeltaIgnition } = require("./events/delta-events");
const { idSo, idThread } = require("./events/delta-fields");
const { taoKhoBanGhi } = require("./events/message-records");
const { databaseIgnition, moSocketIgnition } = require("./socket");

const cacLuong = [
  { ten: "settings", requestID: 1, suffix: "_1", query: "29100267736271880" },
  { ten: "authors", requestID: 2, suffix: "_2", query: "28321329644173142" },
];
const khoaTrangThai = "ignition-settings";

function batIgnition({
  cookie,
  trang,
  userID,
  httpMessenger,
  thamSo,
  taoSocket,
  options,
  khoHopThu,
  khiCoTin,
  nhanSuKien,
  nhanTacGia,
}) {
  const { signal, onError, reconnect = true, reconnectDelayMs = 1_000 } = options;
  const appID = String(trang.get("ServerAppID")?.app_id ?? thamSo["x-dgw-appid"]);
  const gocDevice = thamSo["x-dgw-deviceid"];
  if (typeof gocDevice !== "string" || !gocDevice) return;
  const local = nhanSuKien ? null : taoGhepSuKien(khoHopThu, userID, signal, khiCoTin, onError);
  const nhan = nhanSuKien ?? local.nhan;
  const phat = (...args) => Promise.resolve(nhan(...args)).catch(onError);
  const ganTacGia = nhanTacGia ?? local?.nhanTacGia;
  local?.khoiDong();
  const banGhi = taoKhoBanGhi(khoHopThu, gocDevice, phat, ganTacGia);

  async function theoDoi({ ten, requestID, suffix, query }) {
    const deviceID = `${gocDevice.slice(0, -2)}${suffix}`;
    let lanThu = 0;
    while (!signal.aborted) {
      let socket;
      try {
        const result = await httpMessenger.graphql(
          "FBMessengerMailboxQuery",
          "27889457080696458",
          { device_id_for_iris_subscription: deviceID },
          signal,
        );
        const cursor = result.data?.get_fb_mailbox_for_iris_subscription;
        const initial = idSo(cursor?.iris_inactive_subscription_uq_seq_id);
        if (initial === null) throw new Error("Messenger không trả cursor Ignition E2EE.");
        const domain =
          cursor.iris_inactive_subscription_domain == null
            ? null
            : String(cursor.iris_inactive_subscription_domain);
        const cu = khoHopThu.doc(khoaTrangThai, deviceID);
        let sequence = BigInt(cu.domain === domain ? (idSo(cu.sequence) ?? initial) : initial);
        const luuCursor = (value, bumps = []) =>
          khoHopThu.ghiGiaoDich((tx) => {
            for (const [id, time] of bumps) {
              const thread = tx.doc("thread", id);
              const previous = idSo(thread.timestamp);
              if (
                !thread.deleted &&
                thread.timestamp &&
                (previous === null || BigInt(time) > BigInt(previous))
              ) {
                tx.ghi("thread", id, { timestamp: time });
              }
            }
            tx.ghi(khoaTrangThai, deviceID, { domain, sequence: value, pending: [] });
            banGhi.luu(tx);
          });
        if (ten === "settings" && Array.isArray(cu.pending)) {
          for (const [key, value] of cu.pending) phat(value.tin, key);
        }
        const payload = {
          database: databaseIgnition,
          epoch_id: 0,
          failure_count: lanThu,
          version: -3,
          last_applied_cursor: JSON.stringify({ seq_id: JSON.rawJSON(String(sequence)) }),
          sync_params: JSON.stringify({
            user_agent: "WMI Web",
            snapshot_at_ms: Number(cursor.snapshot_timestamp_ms) || Date.now(),
            prevalidated_graphql_doc_id: query,
            ...(domain !== null && { current_iris_domain: domain }),
          }),
        };
        socket = moSocketIgnition({
          cookie,
          thamSo,
          taoSocket,
          options,
          requestID,
          appID,
          deviceID,
          payload,
          xoaCursor: () => luuCursor(null),
          nhanDelta(bytes) {
            const rows = docJson(bytes)?.data?.mi_realtime_messaging_payloads;
            if (!Array.isArray(rows)) return;
            const truoc = sequence;
            const bumps = [];
            for (const delta of rows) {
              const next = idSo(delta?.uq_seq_id);
              if (next === null || BigInt(next) <= sequence) continue;
              sequence = BigInt(next);
              if (delta.__typename === "FBGenericMessageMessagingPayload") {
                banGhi.nhanBanGhi(delta, ten);
                continue;
              }
              if (ten === "authors") continue;
              if (delta.__typename === "FBBumpThreadMessagingPayload") {
                const threadID = idThread(delta);
                const time = idSo(delta.bump_thread?.timestamp_ms);
                if (threadID && time) bumps.push([threadID, time]);
                continue;
              }
              for (const [i, tin] of docDeltaIgnition(delta, khoHopThu).entries()) {
                const match = banGhi.timTacGia(tin.threadID, tin.operationOfflineThreadingID);
                if (match) boSungTacGia(tin, match);
                const scope = JSON.stringify([deviceID, domain]);
                phat(tin, JSON.stringify([deviceID, domain, next, i]), [scope, next, i]);
              }
            }
            if (sequence !== truoc) luuCursor(String(sequence), bumps);
          },
        });
        await socket.ready;
        lanThu = 0;
        await socket.closed;
        if (signal.aborted) return;
        throw socket.error() ?? new Error("Kết nối Ignition E2EE đã ngắt.");
      } catch (loi) {
        if (signal.aborted) return;
        onError(new Error(`Ignition E2EE (${ten}) ${loi.message}`));
      } finally {
        if (socket) {
          socket.close();
          await socket.closed;
        }
      }
      if (!reconnect) return;
      await doi(Math.min(30_000, reconnectDelayMs * 2 ** Math.min(lanThu++, 5)), undefined, {
        signal,
      }).catch((loi) => {
        if (!signal.aborted) throw loi;
      });
    }
  }

  return Promise.all(cacLuong.map(theoDoi));
}

module.exports = { batIgnition };
