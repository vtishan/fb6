const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docIDSo, docKeyThread, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");
const { docMa } = require("../lightspeed/protocol/payload");
const { taoOfflineID } = require("../lightspeed/protocol/ids");
const { dichThreadInfo } = require("./getThreadInfo");

module.exports = (context) => taoJob(context, "createAITheme", 2, async (job, text, thread) => {
  const { adapter, phien, options, signal } = job;
  if (typeof text !== "string" || !text.trim()) throw new TypeError("prompt phải là chuỗi có nội dung.");
  const prompt = text.trim();
  const threadID = docID(thread, "threadID");
  if (laAdapter(adapter, "createAITheme")) {
    const dich = dichThreadInfo(phien, threadID, options);
    return goiJobAdapter(adapter, "createAITheme", [prompt, threadID], { ...options, ...dich, signal });
  }

  const threadKey = docKeyThread(threadID, options);
  const syncGroup = docSyncGroup(options, phien, threadID);
  const timeout = options.timeout ?? 120_000;
  if (!Number.isSafeInteger(timeout) || timeout < 1) throw new TypeError("timeout phải là số mili giây nguyên dương.");
  if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
  if (phien.lightspeed?.ketNoi.readyState !== 1) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");

  const deadline = AbortSignal.timeout(Math.min(timeout, 2_147_483_647));
  const signalReq = signal ? AbortSignal.any([signal, deadline]) : deadline;
  const { data } = await phien.httpMessenger.graphql("useGenerateAIThemeMutation", "27816230361326792", {
    input: { bypass_cache: true, caller: "MESSENGER", num_themes: 1, prompt },
  }, signalReq);
  signalReq.throwIfAborted();
  const chuDe = data?.xfb_generate_ai_themes_from_prompt;
  if (chuDe?.success !== true || chuDe.themes?.[0]?.id == null) {
    throw new Error("Messenger không trả chủ đề AI đã tạo.");
  }
  const themeID = docIDSo(chuDe.themes[0].id, "themeID");
  const ketQua = { success: true, pending: false, threadID, prompt, themeID };
  // LSOptimisticUpdateThreadTheme dùng hàng đợi này cho tác vụ áp dụng chủ đề AI.
  return guiJobLightspeed({ ...job, signal: signalReq }, "1013", JSON.stringify(["ai_generated_theme", taoOfflineID()]), {
    thread_key: JSON.rawJSON(threadKey),
    theme_fbid: JSON.rawJSON(themeID),
    sync_group: syncGroup,
  }, xacNhanTacVu(ketQua, (lenh) => lenh[1] === "updateThreadTheme" && docMa(lenh, 0) === threadKey &&
    docMa(lenh, 1) === themeID));
});
