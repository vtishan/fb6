const { taoThongTin } = require("../../../../../shared/delta");
const { docOTID } = require("../../../../../shared/ids");
const { docMaTinTheoOTID, ghiMaTinTheoOTID } = require("../../../../../shared/message-otid");
const { docAdmin } = require("../../../messages/events/admin");
const { docPayloadSuKien } = require("../../../protocol/protobuf/events/decode");
const { docDauTin, idSo, idThread, maTin } = require("./delta-fields");

const tuoiBanGhiTinMs = 60_000;
const gioiHanBanGhi = 256;
const gioiHanProtobufLuu = 16_384;
const khoaBanGhi = "ignition-admin";

function docProtobufQuanTri(wire) {
  const info = docPayloadSuKien(Buffer.from(wire, "base64"));
  if (info.admin && (info.admin !== "messagePinned" || ["PINNED", "UNPINNED"].includes(info.data.action))) {
    return info;
  }
}

function taoKhoBanGhi(khoHopThu, gocDevice, phat, ganTacGia) {
  const saved = khoHopThu.doc(khoaBanGhi, gocDevice).records;
  const banGhi = new Map(Array.isArray(saved) ? saved : []);
  const protobufDaDoc = new WeakMap();
  const tacGiaTheoOtid = new Map();
  for (const record of banGhi.values()) {
    if (record.expiresAt > Date.now() && record.operationOfflineThreadingID) {
      tacGiaTheoOtid.set(
        JSON.stringify([record.threadID, record.operationOfflineThreadingID]),
        record,
      );
    }
  }

  function nhanBanGhi(delta, source) {
    const threadID = idThread(delta);
    const nodeID = delta.message?.id;
    if (!threadID || typeof nodeID !== "string" || !nodeID) return;
    const key = JSON.stringify([threadID, nodeID]);
    const now = Date.now();
    const old = banGhi.get(key);
    const previous = old?.expiresAt > now ? old : {};
    const record = { ...previous, expiresAt: now + tuoiBanGhiTinMs };
    const wire = delta.message?.content?.protobuf_stanzas?.top_level_protobuf_unencrypted
      ?.unencrypted_protobuf;
    if (!record.info) {
      const wireTruoc = protobufDaDoc.get(previous);
      const wireLuu = (typeof wire === "string" && wire) || wireTruoc;
      if (wireLuu && wireLuu !== wireTruoc) {
        const info = docProtobufQuanTri(wireLuu);
        if (info) record.info = info;
      }
      if (!record.info && wireLuu?.length <= gioiHanProtobufLuu) protobufDaDoc.set(record, wireLuu);
    }
    const row = { threadID, nodeID, isGroup: delta.is_msgr_e2ee_group_thread, ...docDauTin(delta) };
    for (const [field, value] of Object.entries(row)) {
      if (value != null && (record[field] == null || source === "authors")) {
        record[field] = value;
      }
    }
    banGhi.set(key, record);
    const { info, messageID, operationOfflineThreadingID, senderID, timestamp } = record;
    if (operationOfflineThreadingID) {
      const matchKey = JSON.stringify([threadID, operationOfflineThreadingID]);
      tacGiaTheoOtid.set(matchKey, record);
      if (messageID && messageID !== operationOfflineThreadingID) {
        const daLuu = docMaTinTheoOTID(khoHopThu, threadID, operationOfflineThreadingID);
        if (daLuu !== messageID && daLuu !== null) {
          khoHopThu.ghiGiaoDich((tx) =>
            ghiMaTinTheoOTID(tx, threadID, operationOfflineThreadingID, messageID),
          );
        }
      }
    }
    if (info) {
      const isGroup = record.isGroup ?? khoHopThu.doc("thread", threadID).isGroup;
      const meta = info.metadata;
      const actor = senderID ?? docOTID(meta?.senderId);
      const time = timestamp ?? idSo(meta?.timestampMs);
      const thongTin = taoThongTin(
        threadID,
        isGroup,
        actor,
        messageID ?? maTin(meta?.messageId),
        time,
      );
      phat(
        {
          ...docAdmin(thongTin, info.admin, info.data),
          encrypted: false,
          source: "ignition_admin",
          operationOfflineThreadingID,
        },
        key,
      );
    }
    if (operationOfflineThreadingID) ganTacGia?.(record);
    for (const cache of [banGhi, tacGiaTheoOtid]) {
      for (const [id, entry] of cache) {
        if (entry.expiresAt <= now || cache.size > gioiHanBanGhi) {
          cache.delete(id);
        }
      }
    }
  }

  function timTacGia(threadID, operationOfflineThreadingID) {
    if (!operationOfflineThreadingID) return;
    const key = JSON.stringify([threadID, operationOfflineThreadingID]);
    const record = tacGiaTheoOtid.get(key);
    if (record?.expiresAt > Date.now()) return record;
  }

  function luu(tx) {
    tx.ghi(khoaBanGhi, gocDevice, { records: [...banGhi] });
  }

  return { nhanBanGhi, timTacGia, luu };
}

module.exports = { taoKhoBanGhi };
