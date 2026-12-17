const { randomInt } = require("node:crypto");
const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter } = require("../models/job");

module.exports = (context, ten = "setActiveStatus") => taoJob(context, ten, 1,
  async ({ adapter, phien, options, signal }, enabled) => {
    if (typeof enabled !== "boolean") throw new TypeError("enabled phải là boolean.");
    if (laAdapter(adapter, ten)) return goiJobAdapter(adapter, ten, [enabled], options);
    const http = phien?.httpMessenger;
    if (!http) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");

    const tenQuery = "MWChatViewerChatVisibilityHookQuery";
    await http.post("https://www.facebook.com/ajax/chat/privacy/visibility.php", {
      visibility: Number(enabled), window_id: randomInt(0x1_0000_0000),
    }, signal, ten);
    const { data } = await http.graphql(tenQuery, "25944645318546054", {}, signal);
    const viewer = data?.viewer;
    const viewerID = viewer?.actor?.id ?? viewer?.id;
    if (viewerID != null && String(viewerID) !== phien.userID) throw new Error("Messenger trả trạng thái của tài khoản khác.");
    if ((viewer?.chat_visibility_on_facebook ?? viewer?.chat_visibility) !== enabled) {
      throw new Error("Messenger chưa xác nhận thay đổi trạng thái hoạt động.");
    }
    return { success: true, enabled };
  });
