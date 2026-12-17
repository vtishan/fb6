const { guiTacVuLightspeed } = require("../lightspeed");

function docSyncGroup({ syncGroup }, phien, threadID) {
  const cached = threadID == null ? undefined : phien?.khoHopThu?.doc("thread", threadID);
  syncGroup ??= cached?.deleted || cached?.syncGroup == null ? 1 : Number(cached.syncGroup);
  if (!Number.isSafeInteger(syncGroup) || syncGroup < 1) {
    throw new TypeError("syncGroup phải là số nguyên dương.");
  }
  return syncGroup;
}

function guiJobLightspeed({ phien, adapter, signal }, label, queue_name, payload, docKetQua) {
  const task = { label, queue_name, payload: JSON.stringify(payload) };
  if (adapter) return adapter.guiTacVu(task, docKetQua, signal);
  if (!phien?.lightspeed) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");
  return guiTacVuLightspeed(phien.lightspeed, task, docKetQua, signal);
}

module.exports = { docSyncGroup, guiJobLightspeed };
