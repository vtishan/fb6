const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docIDSo, docKeyThread, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

module.exports = (context) => taoJob(context, "changeThreadColor", 2, async (job, luaChon, thread) => {
  const { adapter, phien, options, signal } = job;
  const threadID = docID(thread, "threadID");
  const giaTri = docID(luaChon, "themeID hoặc màu hex");
  const { isE2EE, isGroup } = docDichE2EE(phien, threadID, { isGroup: true, ...options });
  if (laAdapter(adapter, "changeThreadColor")) {
    return goiJobAdapter(adapter, "changeThreadColor", [giaTri, threadID], { ...options, isGroup, isE2EE });
  }

  const threadKey = docKeyThread(threadID, options);
  if (/^(?:#[0-9a-f]{6}|(?=[0-9a-f]*[a-f])[0-9a-f]{6})$/i.test(giaTri)) {
    if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    const color = "#" + giaTri.replace(/^#/, "").toLowerCase();
    await phien.httpMessenger.post("https://www.facebook.com/messaging/save_thread_color/?source=thread_settings&dpr=1",
      { color_choice: color, thread_or_other_fbid: threadKey }, signal, "changeThreadColor");
    return { success: true, threadID, color };
  }

  const themeID = docIDSo(giaTri, "themeID");
  const ketQua = { success: true, threadID, themeID };
  return guiJobLightspeed(job, "43", "thread_theme", {
    thread_key: JSON.rawJSON(threadKey),
    theme_fbid: JSON.rawJSON(themeID),
    sync_group: docSyncGroup(options),
  }, xacNhanTacVu(ketQua));
});
