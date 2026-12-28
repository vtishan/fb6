const fs = require("node:fs");
const { openAsBlob } = require("node:fs");
const { basename, join } = require("node:path");
const { guiTacVuLightspeed, docPhanHoiGuiTin } = require("../models/lightspeed");
const { kiemTraSignal, voiCallback } = require("../models/job/operation");
const { docID, docDichE2EE, docSyncGroup } = require("../models/job");
const { taoOfflineID } = require("../lightspeed/protocol/ids");

function doanTenVaMime(source, options = {}, responseHeaders = null) {
  let mime = options.mimeType || responseHeaders?.get?.("content-type")?.split(";")[0]?.trim() || "";
  let filename = options.filename || "";

  if (!filename && typeof source === "string") {
    try {
      const parsed = new URL(source);
      filename = basename(parsed.pathname);
    } catch {
      filename = basename(source);
    }
  }

  if (!mime) {
    const lower = filename.toLowerCase();
    if (lower.endsWith(".mp4")) mime = "video/mp4";
    else if (lower.endsWith(".webm")) mime = "video/webm";
    else if (lower.endsWith(".mov")) mime = "video/quicktime";
    else if (lower.endsWith(".mp3")) mime = "audio/mpeg";
    else if (lower.endsWith(".m4a")) mime = "audio/mp4";
    else if (lower.endsWith(".ogg")) mime = "audio/ogg";
    else if (lower.endsWith(".png")) mime = "image/png";
    else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) mime = "image/jpeg";
    else if (lower.endsWith(".gif")) mime = "image/gif";
    else if (lower.endsWith(".webp")) mime = "image/webp";
    else mime = "video/mp4";
  }

  if (!filename || !filename.includes(".")) {
    const ext = mime.split("/")[1]?.replace("quicktime", "mov").replace("mpeg", "mp3") || "mp4";
    filename = `media.${ext}`;
  }

  return { filename, mime };
}

async function taiUrlRaFileTam(url, options, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Không thể tải media từ URL (HTTP ${res.status}).`);
  const maxBytes = options.maxBytes ?? 25 * 1024 * 1024;
  const len = Number(res.headers.get("content-length"));
  if (Number.isFinite(len) && len > maxBytes) {
    throw new Error(`Tệp media vượt quá giới hạn ${(maxBytes / 1024 / 1024).toFixed(0)}MB.`);
  }
  const { filename, mime } = doanTenVaMime(url, options, res.headers);
  const data = Buffer.from(await res.arrayBuffer());
  if (data.byteLength > maxBytes) {
    throw new Error(`Tệp media vượt quá giới hạn ${(maxBytes / 1024 / 1024).toFixed(0)}MB.`);
  }
  const tempDir = join(process.cwd(), "bot", "temp");
  fs.mkdirSync(tempDir, { recursive: true });
  const tempPath = join(tempDir, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${filename}`);
  fs.writeFileSync(tempPath, data);
  return { tempPath, filename, mime };
}

async function chuanBiMediaBlob(source, options, signal) {
  let tempPath = null;
  if (typeof source === "string" && /^https?:\/\//i.test(source)) {
    const downloaded = await taiUrlRaFileTam(source, options, signal);
    tempPath = downloaded.tempPath;
    const rawBlob = await openAsBlob(tempPath);
    return { blob: new Blob([rawBlob], { type: downloaded.mime }), filename: downloaded.filename, mime: downloaded.mime, tempPath };
  }

  if (typeof source === "string") {
    const rawBlob = await openAsBlob(source);
    const { filename, mime } = doanTenVaMime(source, options);
    return { blob: new Blob([rawBlob], { type: mime }), filename, mime, tempPath: null };
  }

  if (source instanceof Blob) {
    const { filename, mime } = doanTenVaMime(source.name || "", { ...options, mimeType: options.mimeType || source.type });
    return { blob: source, filename, mime, tempPath: null };
  }

  if (source instanceof Uint8Array || ArrayBuffer.isView(source)) {
    const { filename, mime } = doanTenVaMime("", options);
    return { blob: new Blob([source], { type: mime }), filename, mime, tempPath: null };
  }

  throw new TypeError("source phải là URL, đường dẫn tệp, Blob hoặc Uint8Array.");
}

function docMediaID(metadataItem) {
  if (!metadataItem || typeof metadataItem !== "object") return null;
  const id = metadataItem.video_id ??
    metadataItem.image_id ??
    metadataItem.gif_id ??
    metadataItem.audio_id ??
    metadataItem.file_id ??
    metadataItem.fbid;
  return id != null ? String(id) : null;
}

module.exports = (context) => function sendAttachment(source, threadID, options = {}, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  options = options && typeof options === "object" ? { ...options } : {};

  try {
    const phien = context.layPhien();
    if (!phien) throw new Error("Chưa mở phiên Messenger để gửi media.");
    threadID = docID(threadID, "threadID");
    const replyID = options.replyToMessageID == null ? null : docID(options.replyToMessageID, "replyToMessageID");
    const signalJob = kiemTraSignal(options.signal);
    const signal = signalJob && phien.signal ? AbortSignal.any([signalJob, phien.signal]) : signalJob ?? phien.signal;
    signal?.throwIfAborted();

    const dich = docDichE2EE(phien, threadID, options);
    if (dich.isE2EE) {
      throw new Error("Đoạn chat này là E2EE — chưa hỗ trợ gửi video đính kèm.");
    }
    if (!phien.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng để tải tệp.");
    if (!phien.lightspeed) throw new Error("Kết nối Lightspeed chưa sẵn sàng.");

    const text = typeof options.text === "string" && options.text.length ? options.text : undefined;

    const promise = (async () => {
      let ownTempPath = null;
      try {
        const { blob, filename, mime, tempPath } = await chuanBiMediaBlob(source, options, signal);
        ownTempPath = tempPath;
        signal?.throwIfAborted();

        const form = new FormData();
        form.set("voice_clip", mime.startsWith("audio/") ? "true" : "false");
        form.set("attachment[]", blob, filename);

        const uploadRes = await phien.httpMessenger.post(
          "https://www.facebook.com/ajax/mercury/upload.php",
          form,
          signal,
          "sendAttachment"
        );

        const metadata = uploadRes.payload?.metadata ?? uploadRes.metadata ?? [];
        const first = Array.isArray(metadata) ? metadata[0] : (metadata && typeof metadata === "object" ? Object.values(metadata)[0] : null);
        const mediaID = docMediaID(first);
        if (!mediaID) {
          throw new Error(`Messenger không trả về ID media (keys: ${first ? Object.keys(first).join(",") : "empty"}).`);
        }

        const syncGroup = docSyncGroup(options, phien, threadID);
        const otid = taoOfflineID();
        const task = {
          label: "46",
          queue_name: threadID,
          payload: JSON.stringify({
            thread_id: threadID,
            otid,
            source: 0,
            send_type: 3,
            sync_group: syncGroup,
            mark_thread_read: false,
            attachment_fbids: [mediaID],
            ...(replyID && { reply_metadata: { reply_source_id: replyID, reply_source_type: 1, reply_type: 0 } })
          })
        };

        const sent = await guiTacVuLightspeed(
          phien.lightspeed,
          task,
          (goi, laPhanHoi) => docPhanHoiGuiTin(goi, laPhanHoi, threadID, otid),
          signal
        );

        if (text) {
          const textOtid = taoOfflineID();
          const textTask = {
            label: "46",
            queue_name: threadID,
            payload: JSON.stringify({
              thread_id: threadID,
              otid: textOtid,
              source: 0,
              send_type: 1,
              sync_group: syncGroup,
              mark_thread_read: false,
              text,
              ...(replyID && { reply_metadata: { reply_source_id: replyID, reply_source_type: 1, reply_type: 0 } })
            })
          };
          await guiTacVuLightspeed(
            phien.lightspeed,
            textTask,
            (goi, laPhanHoi) => docPhanHoiGuiTin(goi, laPhanHoi, threadID, textOtid),
            signal
          ).catch(() => {});
        }

        return { ...sent, mediaID, threadID };
      } finally {
        if (ownTempPath) {
          try { fs.unlinkSync(ownTempPath); } catch {}
        }
      }
    })();

    return voiCallback(promise, callback);
  } catch (loi) {
    return voiCallback(Promise.reject(loi), callback);
  }
};
