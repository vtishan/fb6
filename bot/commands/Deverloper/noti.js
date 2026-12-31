const fs = require("node:fs");
const path = require("node:path");
const { getDevelopers } = require("../../utils/permissions");

function getExtFromAttachment(att, contentType = "") {
    if (att?.filename && att.filename.includes(".")) {
        const ext = path.extname(att.filename).toLowerCase();
        if (ext && ext.length <= 6) return ext;
    }
    const ct = String(contentType || "").toLowerCase();
    if (ct.includes("video/mp4")) return ".mp4";
    if (ct.includes("video/webm")) return ".webm";
    if (ct.includes("video/quicktime")) return ".mov";
    if (ct.includes("audio/mp4") || ct.includes("audio/m4a")) return ".m4a";
    if (ct.includes("audio/mpeg")) return ".mp3";
    if (ct.includes("audio/ogg")) return ".ogg";
    if (ct.includes("image/png")) return ".png";
    if (ct.includes("image/gif")) return ".gif";
    if (ct.includes("image/webp")) return ".webp";
    if (ct.includes("image/jpeg") || ct.includes("image/jpg")) return ".jpg";

    const type = String(att?.type || "").toLowerCase();
    if (type === "video") return ".mp4";
    if (type === "audio") return ".m4a";
    if (type === "animated_image") return ".gif";
    if (type === "photo" || type === "image") return ".jpg";
    return ".bin";
}

function looksLikeImageUrl(url) {
    if (!url) return false;
    return /\.(jpe?g|png|webp|bmp)(\?|$)/i.test(url);
}

function getAttachmentUrl(att) {
    if (!att || typeof att !== "object") return null;
    const type = String(att.type || "").toLowerCase();
    const isVideoOrAudio = type === "video" || type === "audio";

    // Ưu tiên link phát video/âm thanh thật trước
    const primary = att.playable_url_quality_hd || att.playable_url || att.playableUrl || att.video_url || att.audio_url || null;
    if (typeof primary === "string" && /^https?:\/\//i.test(primary)) return primary;

    const url = att.url || null;
    if (typeof url === "string" && /^https?:\/\//i.test(url)) {
        // Với video/audio: không chấp nhận URL ảnh thumbnail
        if (isVideoOrAudio && looksLikeImageUrl(url)) return null;
        return url;
    }

    // Chỉ dùng previewUrl/largePreviewUrl cho ảnh/GIF/share, KHÔNG dùng cho video/audio
    if (!isVideoOrAudio) {
        const preview = att.largePreviewUrl || att.previewUrl || null;
        if (typeof preview === "string" && /^https?:\/\//i.test(preview)) return preview;
    }

    return null;
}

async function resolveAttachmentsAndText(ctx) {
    const { api, event, args } = ctx;
    const customText = args.join(" ").trim();
    const replyMsg = event.messageReply || null;

    let text = customText;
    let rawAttachments = Array.isArray(event.attachments) ? event.attachments.filter(Boolean) : [];

    // Nếu không đính kèm trực tiếp mà reply tin nhắn -> lấy từ tin nhắn được reply
    if (rawAttachments.length === 0 && replyMsg) {
        if (Array.isArray(replyMsg.attachments) && replyMsg.attachments.length > 0) {
            rawAttachments = replyMsg.attachments.filter(Boolean);
        }
        if (!text && typeof replyMsg.body === "string" && replyMsg.body.trim()) {
            text = replyMsg.body.trim();
        }
    }

    // Trường hợp Lightspeed messageReply không kèm đủ attachment/url -> tra lịch sử thread
    const needLookup = replyMsg?.messageID && (
        rawAttachments.length === 0 ||
        rawAttachments.some((a) => !getAttachmentUrl(a) && a.type !== "sticker" && a.type !== "share")
    );
    if (needLookup && typeof api.getThreadHistory === "function") {
        try {
            const history = await api.getThreadHistory(String(event.threadID), {
                limit: 20,
                isGroup: Boolean(event.isGroup),
                ...(event.isE2EE ? { isE2EE: true } : {})
            });
            const messages = Array.isArray(history?.messages) ? history.messages : (Array.isArray(history) ? history : []);
            const found = messages.find((m) => String(m?.messageID) === String(replyMsg.messageID));
            if (found) {
                if (Array.isArray(found.attachments) && found.attachments.length > 0) {
                    rawAttachments = found.attachments.filter(Boolean);
                }
                if (!text && typeof found.body === "string" && found.body.trim()) {
                    text = found.body.trim();
                }
            }
        } catch {}
    }

    const mediaItems = rawAttachments
        .filter((a) => a && a.type !== "sticker")
        .map((a) => ({ att: a, url: getAttachmentUrl(a) }))
        .filter((x) => x.url);

    return { text, mediaItems, hasReply: Boolean(replyMsg) };
}

async function downloadTempFiles(mediaItems) {
    const tempDir = path.join(__dirname, "..", "..", "temp");
    fs.mkdirSync(tempDir, { recursive: true });
    const files = [];
    const skipped = [];
    const maxBytes = 50 * 1024 * 1024;

    for (let i = 0; i < mediaItems.length; i++) {
        const { att, url } = mediaItems[i];
        const attType = String(att?.type || "").toLowerCase();
        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
            if (!res.ok) {
                skipped.push(`${attType || "media"} (HTTP ${res.status})`);
                continue;
            }
            const ct = String(res.headers.get("content-type") || "").toLowerCase();
            // Chặn trường hợp URL video/audio thực chất trả về ảnh thumbnail
            if ((attType === "video" || attType === "audio") && ct.startsWith("image/")) {
                skipped.push(`${attType} (chỉ có ảnh thumbnail, không có link phát)`);
                continue;
            }
            const buf = Buffer.from(await res.arrayBuffer());
            if (!buf.byteLength) {
                skipped.push(`${attType || "media"} (rỗng 0 bytes)`);
                continue;
            }
            if (buf.byteLength > maxBytes) {
                skipped.push(`${attType || "media"} (${(buf.byteLength / 1024 / 1024).toFixed(1)} MB > 50MB)`);
                continue;
            }
            const ext = getExtFromAttachment(att, ct);
            const filePath = path.join(tempDir, `noti_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}${ext}`);
            fs.writeFileSync(filePath, buf);
            files.push({ filePath, url, type: attType || "file" });
        } catch (err) {
            skipped.push(`${attType || "media"} (${err.message})`);
        }
    }
    return { files, skipped };
}

module.exports = {
    name: "noti",
    description: "Gửi thông báo (chữ, ảnh, video hoặc reply media) tới toàn bộ box — Chỉ Developer",
    category: "Developer",
    aliases: ["sendall", "thongbao", "broadcast", "tb"],
    usage: [
        "{prefix}noti <nội dung> — Gửi thông báo chữ tới toàn bộ box",
        "{prefix}noti <nội dung> (kèm ảnh/video) — Gửi media kèm chữ",
        "Reply tin nhắn (chữ/ảnh/video/âm thanh) kèm {prefix}noti [chữ] — Chuyển tiếp sang full box",
        "Người dùng reply tin nhắn thông báo → bot tự chuyển tiếp về DM Developer"
    ],
    cooldown: 5,
    permissions: 4, // Developer

    async execute(ctx) {
        const { api, event, bot, reply, prefix } = ctx;
        const { text, mediaItems } = await resolveAttachmentsAndText(ctx);

        if (!text && mediaItems.length === 0) {
            return reply(
                `⚠️ Cú pháp: ${prefix}noti <nội dung>\n` +
                `• Có thể đính kèm ảnh/video hoặc reply vào tin nhắn chữ/ảnh/video/âm thanh của bot hay người khác.`
            );
        }

        // Lấy toàn bộ danh sách nhóm (box)
        let threads = [];
        try {
            const list = await api.getThreadList({ limit: 50, isGroup: true });
            threads = Array.isArray(list) ? list : (Array.isArray(list?.threads) ? list.threads : []);
        } catch (err) {
            return reply(`❌ Không thể lấy danh sách box: ${err.message}`);
        }

        const currentID = String(event.threadID);
        const targetMap = new Map();
        for (const t of threads) {
            const id = String(t?.threadID || t?.id || "");
            if (!id) continue;
            targetMap.set(id, {
                threadID: id,
                name: t?.threadName || t?.name || id,
                isE2EE: Boolean(t?.isE2EE)
            });
        }

        // Nếu đang ở trong nhóm và có các nhóm khác -> bỏ qua nhóm hiện tại để khỏi trùng lặp ngay dưới lệnh
        let targets = Array.from(targetMap.values());
        let skippedCurrent = false;
        if (event.isGroup && targets.length > 1) {
            targets = targets.filter((t) => t.threadID !== currentID);
            skippedCurrent = true;
        }

        if (!targets.length) {
            return reply("🍃 Không tìm thấy box nào để gửi thông báo.");
        }

        const header = "📢 THÔNG BÁO TỪ DEVELOPER\n━━━━━━━━━━━━━━";
        const footer = "\n\n↩ Reply tin nhắn này để phản hồi lại Developer!";
        const messageText = text ? `${header}\n${text}${footer}` : `${header}${footer}`;

        let tempFiles = [];
        let skippedMedia = [];
        try {
            if (mediaItems.length > 0) {
                const dl = await downloadTempFiles(mediaItems);
                tempFiles = dl.files;
                skippedMedia = dl.skipped;
            }

            if (tempFiles.length === 0 && skippedMedia.length > 0 && !text) {
                return reply(`⚠️ Không thể lấy file video/âm thanh gốc: ${skippedMedia.join(", ")}`);
            }

            const statusMsg = await reply(
                `⏳ Đang gửi thông báo tới ${targets.length} box` +
                `${tempFiles.length ? ` (kèm ${tempFiles.length} media)` : ""}...`
            );

            let okCount = 0;
            let textOnlyCount = 0;
            let failCount = 0;

            for (let i = 0; i < targets.length; i++) {
                const target = targets[i];
                const sendOpts = {
                    isGroup: true,
                    ...(target.isE2EE ? { isE2EE: true } : {})
                };

                try {
                    if (tempFiles.length > 0) {
                        let mediaSent = false;
                        for (let m = 0; m < tempFiles.length; m++) {
                            const f = tempFiles[m];
                            const caption = m === 0 ? messageText : "";
                            try {
                                const res = await api.sendAttachment(f.filePath, target.threadID, {
                                    ...sendOpts,
                                    text: caption || undefined
                                });
                                if (res?.messageID) {
                                    bot?.trackBotMessage?.(target.threadID, res.messageID);
                                    if (m === 0) {
                                        bot?.trackNotiMessage?.(res.messageID, {
                                            threadID: target.threadID,
                                            threadName: target.name,
                                            text: text || "[media]",
                                            devID: event.senderID,
                                            sentAt: Date.now()
                                        });
                                    }
                                }
                                mediaSent = true;
                            } catch {
                                // E2EE hoặc lỗi gửi media -> fallback gửi chữ + link ở dưới
                            }
                        }

                        if (mediaSent) {
                            okCount++;
                        } else {
                            const fallbackLinks = tempFiles.map((f) => f.url).join("\n");
                            const fbRes = await api.sendMessage(`${messageText}\n\n${fallbackLinks}`, target.threadID, null, sendOpts);
                            if (fbRes?.messageID) {
                                bot?.trackBotMessage?.(target.threadID, fbRes.messageID);
                                bot?.trackNotiMessage?.(fbRes.messageID, {
                                    threadID: target.threadID,
                                    threadName: target.name,
                                    text: text || "[media]",
                                    devID: event.senderID,
                                    sentAt: Date.now()
                                });
                            }
                            textOnlyCount++;
                        }
                    } else {
                        const res = await api.sendMessage(messageText, target.threadID, null, sendOpts);
                        if (res?.messageID) {
                            bot?.trackBotMessage?.(target.threadID, res.messageID);
                            bot?.trackNotiMessage?.(res.messageID, {
                                threadID: target.threadID,
                                threadName: target.name,
                                text,
                                devID: event.senderID,
                                sentAt: Date.now()
                            });
                        }
                        okCount++;
                    }
                } catch {
                    failCount++;
                }

                // Giãn nhịp nhẹ giữa các box để tránh spam
                if (i < targets.length - 1) {
                    await new Promise((r) => setTimeout(r, 1200));
                }
            }

            if (statusMsg?.messageID) {
                try {
                    await api.unsendMessage(statusMsg.messageID, {
                        threadID: event.threadID,
                        isGroup: Boolean(event.isGroup),
                        isE2EE: Boolean(event.isE2EE)
                    });
                } catch {}
            }

            return reply(
                `✅ ĐÃ GỬI THÔNG BÁO HOÀN TẤT\n` +
                `━━━━━━━━━━━━━━\n` +
                `• Thành công: ${okCount}/${targets.length} box\n` +
                (textOnlyCount ? `• Chỉ gửi chữ (E2EE/lỗi media): ${textOnlyCount} box\n` : "") +
                (skippedMedia.length ? `• Media bỏ qua: ${skippedMedia.join(", ")}\n` : "") +
                (failCount ? `• Thất bại: ${failCount} box\n` : "") +
                (skippedCurrent ? `• Đã bỏ qua box hiện tại.` : "")
            );
        } finally {
            for (const f of tempFiles) {
                if (f?.filePath && fs.existsSync(f.filePath)) {
                    try { fs.unlinkSync(f.filePath); } catch {}
                }
            }
        }
    },

    async handleReply(ctx, record) {
        const { api, event, bot, reply, getUserName } = ctx;
        const content = String(event.body || "").trim();
        if (!content) return;

        const devIDs = Array.from(new Set([
            ...(record?.devID ? [String(record.devID)] : []),
            ...getDevelopers().map(String)
        ])).filter(Boolean);
        if (!devIDs.length) return;

        const senderName = await getUserName(event.senderID);
        let boxName = record?.threadName || String(event.threadID);
        if (event.isGroup) {
            try {
                const info = await api.getThreadInfo(String(event.threadID));
                if (info?.threadName || info?.name) boxName = info.threadName || info.name;
            } catch {}
        }

        const timeStr = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
        const dmText =
            `💬 PHẢN HỒI THÔNG BÁO (!noti)\n` +
            `━━━━━━━━━━━━━━\n` +
            `👤 Người dùng: ${senderName} (${event.senderID})\n` +
            `👥 Box: ${boxName} (${event.threadID})\n` +
            (record?.text ? `📌 Thông báo gốc: ${record.text}\n` : "") +
            `📝 Nội dung phản hồi:\n${content}\n` +
            `🕒 ${timeStr}`;

        let sent = 0;
        for (const devID of devIDs) {
            try {
                const res = await api.sendMessage(dmText, devID, null, { isGroup: false });
                if (res?.messageID) bot?.trackBotMessage?.(devID, res.messageID);
                sent++;
            } catch {}
        }

        if (sent > 0) {
            return reply("✅ Đã gửi phản hồi của bạn tới Developer!");
        }
    }
};
