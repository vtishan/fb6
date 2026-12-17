const { openAsBlob } = require("node:fs");
const { basename } = require("node:path");
const { addAbortSignal, Readable } = require("node:stream");
const { buffer } = require("node:stream/consumers");
const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, docID, docIDSo, docKeyThread, docDichE2EE, docSyncGroup, guiJobLightspeed } = require("../models/job");
const { xacNhanTacVu } = require("../models/lightspeed");

function docDinhDang(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  const dau = bytes.toString("latin1");
  if (dau.startsWith("GIF87a") || dau.startsWith("GIF89a")) return "gif";
  if (dau.startsWith("RIFF") && dau.slice(8, 12) === "WEBP") return "webp";
  if (dau.startsWith("BM")) return "bmp";
  if (dau.startsWith("II\x2a\0") || dau.startsWith("MM\0\x2a")) return "tiff";
  throw new TypeError("Ảnh nhóm phải ở định dạng PNG, JPEG, GIF, WebP, BMP hoặc TIFF.");
}

async function chuanBiAnh(image, filename, signal) {
  let blob;
  let tenGoc;
  if (typeof image === "string") {
    blob = await openAsBlob(image);
    tenGoc = image;
  } else if (image instanceof Blob) {
    blob = image;
    tenGoc = image.name;
  } else if (image instanceof Uint8Array) {
    blob = new Blob([image]);
  } else if (image instanceof Readable) {
    blob = new Blob([await buffer(signal ? addAbortSignal(signal, image) : image)]);
    tenGoc = image.path;
  } else {
    throw new TypeError("image phải là đường dẫn tệp, Buffer, Blob, Readable hoặc object có imageID.");
  }

  signal?.throwIfAborted();
  const dinhDang = docDinhDang(Buffer.from(await blob.slice(0, 12).arrayBuffer()));
  const ten = filename ?? tenGoc;
  const tenTep = typeof ten === "string" ? basename(ten.trim()) : "";
  const form = new FormData();
  form.set("images_only", "true");
  form.set("attachment[]", new Blob([blob], { type: `image/${dinhDang}` }), tenTep || `avatar.${dinhDang}`);
  return form;
}

module.exports = (context) => taoJob(context, "changeThreadImage", 2, async (job, image, thread) => {
  const { adapter, phien, options, signal } = job;
  const threadID = docID(thread, "threadID");
  const { isE2EE } = docDichE2EE(phien, threadID, { ...options, isGroup: true });
  if (laAdapter(adapter, "changeThreadImage")) {
    return goiJobAdapter(adapter, "changeThreadImage", [image, threadID], { ...options, isGroup: true, isE2EE });
  }

  const threadKey = docKeyThread(threadID, options);
  const syncGroup = docSyncGroup(options);
  if (!phien?.lightspeed && !adapter) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");
  let id = image?.imageID;
  if (id == null) {
    if (!phien?.httpMessenger) throw new Error("Cần phiên HTTP Messenger để tải ảnh hoặc truyền imageID đã tải lên.");
    const form = await chuanBiAnh(image, options.filename, signal);
    signal?.throwIfAborted();
    const ketQua = await phien.httpMessenger.post("https://www.facebook.com/ajax/mercury/upload.php",
      form, signal, "changeThreadImage");
    id = (ketQua.payload?.metadata ?? ketQua.metadata)?.[0]?.image_id;
    if (id == null) throw new Error("Messenger không trả imageID sau khi tải ảnh.");
  }
  const imageID = docIDSo(id, "imageID");
  return guiJobLightspeed(job, "37", "thread_image", {
    thread_key: JSON.rawJSON(threadKey),
    image_id: JSON.rawJSON(imageID),
    sync_group: syncGroup,
  }, xacNhanTacVu({ success: true, threadID, imageID }));
});
