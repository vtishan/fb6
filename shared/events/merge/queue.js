const { docOTID } = require("../../ids");
const { ganNoiDung, gopTin, boSungTacGia } = require("./content");
const {
  doiCompanionMs,
  loaiGhim,
  mieuTa,
  cungThaoTac,
  coDichGhim,
  nhomThuTu,
  sapXepSettings,
} = require("./match");

const tuoiGhepMs = 2 * doiCompanionMs;
const tuoiReplayMs = 7 * 24 * 60 * 60 * 1000;
const gioiHanCho = 256;
const gioiHanDaPhat = 2048;
const cauHinh = "e2ee-event-merge";

function taoGhepSuKien(kho, userID, signal, khiCoTin, onError) {
  const stored = kho.doc(cauHinh, "state");
  const pending = Array.isArray(stored.pending) ? stored.pending : [];
  const recent = Array.isArray(stored.recent) ? stored.recent : [];
  let timer;
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });

  function luu(now) {
    while (
      recent.length &&
      (recent.length > gioiHanDaPhat || recent[0].at + tuoiReplayMs <= now)
    )
      recent.shift();
    kho.ghiGiaoDich((tx) => tx.ghi(cauHinh, "state", { pending, recent }));
  }

  function xa(now = Date.now(), changed = false) {
    if (signal.aborted) return;
    clearTimeout(timer);
    const events = [],
      blocked = new Set();
    let expires = Infinity;
    for (let i = 0; i < pending.length; ) {
      const row = pending[i];
      const order = nhomThuTu(row.tin);
      const du = row.tin.messageID && row.tin.senderID && row.tin.timestamp;
      if (
        blocked.has(order) ||
        (row.until > now && pending.length <= gioiHanCho && !(du && row.parts.length > 1))
      ) {
        if (!blocked.has(order)) expires = Math.min(expires, row.until);
        blocked.add(order);
        i++;
        continue;
      }
      pending.splice(i, 1);
      recent.push({ parts: row.parts, at: now });
      const { tin } = row;
      const target = loaiGhim.has(tin.kind) && mieuTa(tin, kho).target;
      if (target) tin.logMessageData.pinned_message_id = target;
      events.push(ganNoiDung(tin, kho, userID));
    }
    if (changed || events.length) luu(now);
    if (expires < Infinity)
      timer = setTimeout(
        () => {
          try {
            xa();
          } catch (loi) {
            onError(loi);
          }
        },
        Math.max(1, expires - now),
      );
    for (const event of events) {
      try {
        Promise.resolve(khiCoTin(event)).catch(onError);
      } catch (loi) {
        onError(loi);
      }
    }
  }

  function nhan(tin, key, order) {
    if (signal.aborted) return;
    const desc = tin.isE2EE && mieuTa(tin, kho);
    if (!desc || (desc.value === undefined && !desc.ghim && !desc.id && !key))
      return khiCoTin(tin);
    const now = Date.now();
    const part = { ...desc, key, order, seen: now };
    const gan = (row) =>
      row.parts.some((cu) => (key && key === cu.key) || cungThaoTac(part, cu, false, kho));
    const daPhat = recent.find((row) => row.at + tuoiReplayMs > now && gan(row));
    if (daPhat) {
      if (
        !daPhat.parts.some(
          (cu) => cu.source === part.source && cu.key === part.key && cu.id === part.id,
        )
      ) {
        daPhat.parts.push(part);
        xa(now, true);
      }
      return;
    }
    const coTheGhep = (row) =>
      !row.parts.some((cu) => cu.source === part.source) &&
      row.parts.some((cu) => now - cu.seen <= tuoiGhepMs && cungThaoTac(part, cu, true, kho));
    const gap = pending.find(gan);
    let match = gap;
    if (!match) {
      const candidates = [...recent.filter(coTheGhep), ...pending.filter(coTheGhep)];
      if (!part.ghim || candidates.length <= 1) match = candidates[0];
      else if (coDichGhim(part)) match = candidates.find((row) => row.parts.some(coDichGhim));
    }
    if (match) {
      const i = match.parts.findIndex((cu) => cu.source === part.source);
      if (i < 0) match.parts.push(part);
      else
        match.parts[i] = {
          ...match.parts[i],
          ...Object.fromEntries(Object.entries(part).filter(([, value]) => value != null)),
        };
      if (match.tin) {
        match.tin = gopTin(match.tin, tin);
        sapXepSettings(pending, match);
      }
    } else if (desc.value !== undefined || desc.ghim || tin.source === "ignition_admin") {
      pending.push({ parts: [part], tin, until: now + doiCompanionMs });
    } else {
      recent.push({ parts: [part], at: now });
      xa(now, true);
      return khiCoTin(tin);
    }
    xa(now, true);
  }

  function nhanTacGia(record) {
    const { threadID, operationOfflineThreadingID: otid } = record;
    if (signal.aborted || !otid) return;
    let change = false;
    for (const { tin, parts } of pending) {
      if (tin.threadID !== threadID || tin.operationOfflineThreadingID !== otid) continue;
      boSungTacGia(tin, record);
      for (const part of parts) {
        part.senderID ??= tin.senderID;
        part.id ??= tin.messageID;
        part.timestamp ??= docOTID(tin.timestamp);
      }
      change = true;
    }
    if (change) xa(Date.now(), true);
  }

  return { nhan, nhanTacGia, khoiDong: xa };
}

module.exports = { taoGhepSuKien };
