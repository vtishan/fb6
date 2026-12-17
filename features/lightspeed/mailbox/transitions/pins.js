const { docMa, thamSo } = require("../../protocol/payload");

const loaiGhim = new Set(["setPinnedMessage", "setOrUnsetPinnedMessage", "clearPinnedMessages"]);

function ghiGhim(tx, row, realtime, resetPins, pins) {
  const ten = row[1];
  const e2eePin = ten === "setOrUnsetPinnedMessage";
  const threadID = docMa(row, e2eePin ? 3 : 0);
  if (!threadID) return;
  const key = e2eePin ? "otids" : "messages";
  const old = tx.doc("message-pins", threadID)[key] ?? [];
  if (ten === "clearPinnedMessages") {
    tx.ghi("message-pins", threadID, { [key]: [] });
    return;
  }
  const target = docMa(row, e2eePin ? 0 : 1);
  const action = String(thamSo(row, e2eePin ? 2 : 3) ?? "");
  const actionHopLe = e2eePin ? /^-?\d+$/.test(action) : action === "0" || action === "1";
  if (!target || !actionHopLe) return;
  const pin = action === "1" || (e2eePin && action === "2");
  const timestamp = pin ? docMa(row, e2eePin ? 1 : 2) : null;
  const entries = new Map(old);
  const before = entries.get(target);
  if (before?.pin === pin && (before.timestamp === timestamp || timestamp === null)) return;
  entries.delete(target);
  entries.set(target, { pin, timestamp });
  tx.ghi("message-pins", threadID, { [key]: [...entries].slice(-256) });
  if (realtime && (e2eePin || !resetPins.has(threadID))) pins.add(row);
}

module.exports = { loaiGhim, ghiGhim };
