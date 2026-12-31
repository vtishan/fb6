const fs = require("node:fs");
const path = require("node:path");
const { getConfig, getSettings, getPrefix, isAdmin } = require("./utils/settings");
const { checkPermission, isDeveloper, ROLE_NAMES } = require("./utils/permissions");
const { handleTrollReaction } = require("./utils/trollManager");
const { handleAutoGreeting } = require("./utils/autoGreeting");
const { startTimeGreetingScheduler } = require("./utils/timeGreeting");
const { handleBotChat } = require("./utils/beAnhAI");
const { handleMemberJoin } = require("./utils/welcome");
const { handlePrefixOnly, handleWrongCommand } = require("./commands/general/sailenh");
const { startGroupWatcher } = require("./utils/groupWatcher");
const { buildPrewarmQueue } = require("./utils/mediaPicker");
const { recordInteraction, flushChecktt } = require("./utils/checktt");
const { handleAFKEvent } = require("./utils/afk");
const { flushEconomy } = require("./utils/economy");
const { getAntiConfig } = require("./utils/anti");
const { logBot, ANSI } = require("./utils/format");

const DISLIKE_EMOJIS = new Set(["😡", "😠", "😢", "👎", "👎🏻", "👎🏼", "👎🏽", "👎🏾", "👎🏿", "❌", "🗑", "🗑️"]);
const normalizeEmoji = (e) => String(e || "").trim().replace(/\uFE0F/g, "");
const MAX_TRACKED_MESSAGES = 30;
const MEDIA_CACHE_PATH = path.join(__dirname, "data", "media_cache.json");
const NOTI_MESSAGES_PATH = path.join(__dirname, "data", "noti_messages.json");

function loadNotiMessages() {
    try {
        if (fs.existsSync(NOTI_MESSAGES_PATH)) {
            const raw = fs.readFileSync(NOTI_MESSAGES_PATH, "utf8");
            const data = raw.trim() ? JSON.parse(raw) : {};
            return data && typeof data === "object" ? data : {};
        }
    } catch {}
    return {};
}

function saveNotiMessages(map) {
    try {
        fs.mkdirSync(path.dirname(NOTI_MESSAGES_PATH), { recursive: true });
        fs.writeFileSync(NOTI_MESSAGES_PATH, JSON.stringify(map, null, 2), "utf8");
    } catch {}
}

function loadMediaCache() {
    try {
        if (fs.existsSync(MEDIA_CACHE_PATH)) {
            const raw = fs.readFileSync(MEDIA_CACHE_PATH, "utf8");
            const data = raw.trim() ? JSON.parse(raw) : {};
            return data && typeof data === "object" ? data : {};
        }
    } catch {}
    return {};
}

function saveMediaCache(cache) {
    try {
        fs.mkdirSync(path.dirname(MEDIA_CACHE_PATH), { recursive: true });
        fs.writeFileSync(MEDIA_CACHE_PATH, JSON.stringify(cache, null, 2), "utf8");
    } catch {}
}

function extractBotIDFromCookie(cookie) {
    const match = String(cookie || "").match(/(?:^|;\s*)c_user=(\d+)/);
    return match ? match[1] : null;
}

function createBot(options = {}) {
    const bot = {
        api: options.api || null,
        cookie: options.cookie || "",
        botID: options.botID || extractBotIDFromCookie(options.cookie),
        startedAt: Date.now(),
        commands: new Map(),
        aliases: new Map(),
        cooldowns: new Map(),
        activeThreads: new Set(),
        sentMessages: new Map(), // threadID -> string[] (tin nhắn bot vừa gửi)
        seenMessages: new Set(), // Chống xử lý trùng giữa Lightspeed & Group Watcher
        userNameCache: new Map(),
        mediaCache: loadMediaCache(),
        notiMessages: loadNotiMessages(),
        handleReplies: new Map(), // messageID -> pending reply entry
        threadPendingReplies: new Map(), // `${threadID}:${authorID}` -> pending reply entry
        schedulerTimer: null,
        groupWatcher: null,
        prewarmTimer: null,
        prewarming: false,

        registerReply(messageID, entry) {
            const ttlMs = entry.ttlMs ?? 90000;
            const record = {
                ...entry,
                messageID: messageID ? String(messageID) : null,
                expiresAt: Date.now() + ttlMs
            };
            if (record.messageID) this.handleReplies.set(record.messageID, record);
            const threadUserKey = `${record.threadID}:${record.authorID}`;
            this.threadPendingReplies.set(threadUserKey, record);
            setTimeout(() => {
                if (record.messageID && this.handleReplies.get(record.messageID) === record) {
                    this.handleReplies.delete(record.messageID);
                }
                if (this.threadPendingReplies.get(threadUserKey) === record) {
                    this.threadPendingReplies.delete(threadUserKey);
                }
            }, ttlMs).unref?.();
        },

        clearReply(record) {
            if (!record) return;
            if (record.messageID) this.handleReplies.delete(record.messageID);
            const threadUserKey = `${record.threadID}:${record.authorID}`;
            if (this.threadPendingReplies.get(threadUserKey) === record) {
                this.threadPendingReplies.delete(threadUserKey);
            }
        },

        trackNotiMessage(messageID, meta = {}) {
            if (!messageID) return;
            const id = String(messageID);
            this.notiMessages[id] = {
                threadID: meta.threadID ? String(meta.threadID) : null,
                threadName: meta.threadName || null,
                text: typeof meta.text === "string" ? meta.text.slice(0, 200) : "",
                devID: meta.devID ? String(meta.devID) : null,
                sentAt: meta.sentAt || Date.now()
            };
            const keys = Object.keys(this.notiMessages);
            if (keys.length > 200) {
                for (const oldKey of keys.slice(0, keys.length - 200)) {
                    delete this.notiMessages[oldKey];
                }
            }
            saveNotiMessages(this.notiMessages);
        },

        findNotiMessage(event) {
            const replyMsgID = event.messageReply?.messageID ? String(event.messageReply.messageID) : null;
            if (!replyMsgID) return null;
            return this.notiMessages[replyMsgID] || null;
        },

        findPendingReply(event) {
            const now = Date.now();
            const replyMsgID = event.messageReply?.messageID ? String(event.messageReply.messageID) : null;
            if (replyMsgID) {
                const byMsg = this.handleReplies.get(replyMsgID);
                if (byMsg && byMsg.expiresAt > now) return byMsg;
            }
            const trimmed = String(event.body || "").trim().toLowerCase();
            if (/^\d{1,2}$/.test(trimmed) || trimmed === "hủy" || trimmed === "huy" || trimmed === "cancel") {
                const key = `${event.threadID}:${event.senderID}`;
                const byUser = this.threadPendingReplies.get(key);
                if (byUser && byUser.expiresAt > now) return byUser;
            }
            return null;
        },

        async sendFileTracked(filePath, text, threadID, replyToMessageID = null, sendOpts = {}) {
            if (!this.api) throw new Error("API Messenger chưa sẵn sàng.");
            const { fallbackUrl, mimeType, filename, cacheKey } = sendOpts;
            if (typeof this.api.sendAttachment === "function" && filePath) {
                try {
                    const res = await this.api.sendAttachment(filePath, threadID, {
                        isGroup: Boolean(sendOpts.isGroup),
                        ...(sendOpts.isE2EE ? { isE2EE: true } : {}),
                        mimeType,
                        filename,
                        text: text || undefined,
                        replyToMessageID: replyToMessageID || undefined
                    });
                    if (res?.messageID) {
                        this.trackBotMessage(threadID, res.messageID);
                        if (sendOpts.isGroup && this.botID) recordInteraction(threadID, this.botID);
                    }
                    if (cacheKey && res?.mediaID) {
                        this.mediaCache[cacheKey] = String(res.mediaID);
                        saveMediaCache(this.mediaCache);
                    }
                    logBot("MEDIA", `Đã gửi tệp ${filename || path.basename(filePath)} tới ${threadID}`, ANSI.green);
                    return res;
                } catch (err) {
                    logBot("SEND FILE FALLBACK", `${err.message} → gửi kèm link`, ANSI.yellow);
                }
            }
            const fallbackText = fallbackUrl ? `${text ? text + "\n" : ""}🔗 ${fallbackUrl}` : text;
            return this.sendTracked(fallbackText, threadID, replyToMessageID, sendOpts);
        },

        async sendCachedMediaByKey(cacheKey, text, threadID, replyToMessageID = null, sendOpts = {}) {
            if (!this.api || !cacheKey || typeof this.api.sendAttachment !== "function") return null;
            const cachedID = this.mediaCache[cacheKey];
            if (!cachedID) return null;
            try {
                const res = await this.api.sendAttachment(null, threadID, {
                    isGroup: Boolean(sendOpts.isGroup),
                    ...(sendOpts.isE2EE ? { isE2EE: true } : {}),
                    mediaID: cachedID,
                    text: text || undefined,
                    replyToMessageID: replyToMessageID || undefined
                });
                if (res?.messageID) this.trackBotMessage(threadID, res.messageID);
                logBot("MEDIA FAST", `Gửi tức thì từ cache [${cacheKey}] (${cachedID})`, ANSI.green);
                return res;
            } catch (err) {
                logBot("MEDIA CACHE MISS", `ID cache [${cacheKey}] hết hạn, tải lại… (${err.message})`, ANSI.yellow);
                delete this.mediaCache[cacheKey];
                saveMediaCache(this.mediaCache);
                return null;
            }
        },

        hasSeenMessage(messageID) {
            return messageID != null && this.seenMessages.has(String(messageID));
        },

        markMessageSeen(messageID) {
            if (messageID == null) return;
            const id = String(messageID);
            this.seenMessages.add(id);
            if (this.seenMessages.size > 2000) {
                this.seenMessages.delete(this.seenMessages.values().next().value);
            }
        },

        trackBotMessage(threadID, messageID) {
            if (!threadID || !messageID) return;
            const key = String(threadID);
            const list = this.sentMessages.get(key) || [];
            list.push(String(messageID));
            if (list.length > MAX_TRACKED_MESSAGES) list.splice(0, list.length - MAX_TRACKED_MESSAGES);
            this.sentMessages.set(key, list);
        },

        forgetBotMessage(threadID, messageID) {
            const key = String(threadID);
            const list = this.sentMessages.get(key);
            if (!list) return;
            const filtered = list.filter((id) => id !== String(messageID));
            if (filtered.length) this.sentMessages.set(key, filtered);
            else this.sentMessages.delete(key);
        },

        getRecentBotMessages(threadID, count = 10) {
            const list = this.sentMessages.get(String(threadID)) || [];
            return list.slice(-count).reverse();
        },

        hasBotMessage(threadID, messageID) {
            const list = this.sentMessages.get(String(threadID)) || [];
            return list.includes(String(messageID));
        },

        isDislikeEmoji(emoji) {
            const raw = String(emoji || "").trim();
            return DISLIKE_EMOJIS.has(raw) || DISLIKE_EMOJIS.has(normalizeEmoji(raw));
        },

        async sendTracked(text, threadID, replyToMessageID = null, sendOpts = {}) {
            if (!this.api) throw new Error("API Messenger chưa sẵn sàng.");
            let res;
            try {
                res = await this.api.sendMessage(text, threadID, replyToMessageID, sendOpts);
            } catch (err) {
                if (replyToMessageID) {
                    res = await this.api.sendMessage(text, threadID, null, sendOpts);
                } else {
                    throw err;
                }
            }
            if (res?.messageID) {
                this.trackBotMessage(threadID, res.messageID);
                if (sendOpts.isGroup && this.botID) recordInteraction(threadID, this.botID);
            }
            return res;
        },

        async sendMediaTracked(mediaUrl, text, threadID, replyToMessageID = null, sendOpts = {}) {
            if (!this.api) throw new Error("API Messenger chưa sẵn sàng.");
            if (typeof this.api.sendAttachment === "function" && mediaUrl) {
                const cachedID = this.mediaCache[mediaUrl];
                // 1. Gửi siêu tốc bằng mediaID đã cache trên Facebook (bỏ qua tải & upload lại)
                if (cachedID) {
                    try {
                        const res = await this.api.sendAttachment(null, threadID, {
                            ...sendOpts,
                            mediaID: cachedID,
                            text: text || undefined,
                            replyToMessageID: replyToMessageID || undefined
                        });
                        if (res?.messageID) {
                        this.trackBotMessage(threadID, res.messageID);
                        if (sendOpts.isGroup && this.botID) recordInteraction(threadID, this.botID);
                    }
                        logBot("MEDIA FAST", `Gửi tức thì từ cache (${cachedID}) tới ${threadID}`, ANSI.green);
                        return res;
                    } catch (err) {
                        logBot("MEDIA CACHE MISS", `ID cũ hết hạn, đang tải lại… (${err.message})`, ANSI.yellow);
                        delete this.mediaCache[mediaUrl];
                        saveMediaCache(this.mediaCache);
                    }
                }

                // 2. Chưa có cache → tải tạm, upload lên Facebook, lưu mediaID rồi xóa file tạm ngay
                let tempPath = null;
                try {
                    const tempDir = path.join(__dirname, "temp");
                    fs.mkdirSync(tempDir, { recursive: true });
                    let ext = ".mp4";
                    try {
                        const p = path.extname(new URL(mediaUrl).pathname);
                        if (p && p.length <= 6) ext = p;
                    } catch {}
                    tempPath = path.join(tempDir, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);

                    const maxBytes = 25 * 1024 * 1024;
                    let buf = null;
                    let lastDlErr = null;
                    for (let attempt = 1; attempt <= 2; attempt++) {
                        try {
                            const resDownload = await fetch(mediaUrl, { signal: AbortSignal.timeout(60000) });
                            if (!resDownload.ok) throw new Error(`Tải video thất bại (HTTP ${resDownload.status})`);
                            buf = Buffer.from(await resDownload.arrayBuffer());
                            break;
                        } catch (dlErr) {
                            lastDlErr = dlErr;
                            const isPermanent = /HTTP (400|401|403|404|410)\b/.test(dlErr?.message || "");
                            if (attempt < 2 && !isPermanent) {
                                await new Promise((r) => setTimeout(r, 2000));
                            } else {
                                throw dlErr;
                            }
                        }
                    }
                    if (!buf) throw lastDlErr || new Error("Tải video rỗng.");
                    if (buf.byteLength > maxBytes) throw new Error("Video vượt quá 25MB.");
                    fs.writeFileSync(tempPath, buf);
                    logBot("MEDIA", `Đã tải ${path.basename(tempPath)} (${(buf.byteLength / 1024 / 1024).toFixed(2)} MB)`, ANSI.cyan);

                    const res = await this.api.sendAttachment(tempPath, threadID, {
                        ...sendOpts,
                        text: text || undefined,
                        replyToMessageID: replyToMessageID || undefined
                    });
                    if (res?.messageID) {
                        this.trackBotMessage(threadID, res.messageID);
                        if (sendOpts.isGroup && this.botID) recordInteraction(threadID, this.botID);
                    }
                    if (res?.mediaID) {
                        this.mediaCache[mediaUrl] = String(res.mediaID);
                        saveMediaCache(this.mediaCache);
                    }
                    logBot("MEDIA", `Đã gửi video thành công tới ${threadID}`, ANSI.green);
                    return res;
                } catch (err) {
                    logBot("SEND MEDIA FALLBACK", `${err.message} → gửi kèm link`, ANSI.yellow);
                } finally {
                    if (tempPath && fs.existsSync(tempPath)) {
                        try {
                            fs.unlinkSync(tempPath);
                            logBot("MEDIA", `Đã xóa file tạm ${path.basename(tempPath)}`, ANSI.gray);
                        } catch {}
                    }
                }
            }
            const fallbackText = mediaUrl ? `${text ? text + "\n" : ""}${mediaUrl}` : text;
            return this.sendTracked(fallbackText, threadID, replyToMessageID, sendOpts);
        },

        async getUserName(userID) {
            const uid = String(userID || "");
            if (!uid) return "Người dùng";
            const cached = this.userNameCache.get(uid);
            if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.name;
            try {
                const data = await this.api.getUserInfo(uid);
                const info = data?.[uid] || Object.values(data || {})[0];
                const name = info?.name || info?.firstName || uid;
                this.userNameCache.set(uid, { name, at: Date.now() });
                return name;
            } catch {
                return uid;
            }
        },

        loadCommands() {
            this.commands.clear();
            this.aliases.clear();
            const commandsDir = path.join(__dirname, "commands");
            let loadedCount = 0;
            const errors = [];

            const walk = (dir) => {
                if (!fs.existsSync(dir)) return;
                for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                    const fullPath = path.join(dir, entry.name);
                    if (entry.isDirectory()) {
                        walk(fullPath);
                    } else if (entry.name.endsWith(".js")) {
                        try {
                            delete require.cache[require.resolve(fullPath)];
                            const cmd = require(fullPath);
                            if (!cmd?.name || typeof cmd.execute !== "function") continue;
                            const name = cmd.name.toLowerCase();
                            this.commands.set(name, cmd);
                            loadedCount++;
                            if (Array.isArray(cmd.aliases)) {
                                for (const alias of cmd.aliases) {
                                    this.aliases.set(String(alias).toLowerCase(), name);
                                }
                            }
                        } catch (err) {
                            errors.push(`${entry.name}: ${err.message}`);
                            logBot("NẠP LỆNH LỖI", `${entry.name}: ${err.message}`, ANSI.red);
                        }
                    }
                }
            };

            walk(commandsDir);
            return { loadedCount, errors };
        },

        reloadCommands() {
            const utilsDir = path.join(__dirname, "utils");
            if (fs.existsSync(utilsDir)) {
                for (const file of fs.readdirSync(utilsDir)) {
                    if (file.endsWith(".js")) {
                        try {
                            delete require.cache[require.resolve(path.join(utilsDir, file))];
                        } catch {}
                    }
                }
            }
            const result = this.loadCommands();
            logBot("RELOAD", `Đã nạp lại ${result.loadedCount} lệnh.`, ANSI.green);
            return result;
        },

        startPrewarm(config) {
            if (this.prewarmTimer || this.prewarming || config.mediaPrewarmEnabled === false) return;
            if (typeof this.api?.sendAttachment !== "function") return;
            const rawPerCat = Number(config.mediaPrewarmPerCategory);
            const perCat = Number.isFinite(rawPerCat) && rawPerCat > 0 ? rawPerCat : 0; // 0 = FULL toàn bộ
            const batchSize = Math.max(1, Number(config.mediaPrewarmBatchSize) || 5);
            const intervalMs = Math.max(10000, Number(config.mediaPrewarmIntervalMs) || 20000);
            const batchDelayMs = Math.max(15000, Number(config.mediaPrewarmBatchDelayMs) || 60000);
            const queue = buildPrewarmQueue(this.mediaCache, perCat);
            if (!queue.length) {
                logBot("PREWARM", perCat > 0 ? `Đã đủ cache (${perCat} video/chủ đề)` : "Đã cache FULL toàn bộ video!", ANSI.green);
                return;
            }

            this.prewarmStopped = false;
            const total = queue.length;
            const totalBatches = Math.ceil(total / batchSize);
            let done = 0;
            let succeeded = 0;
            let failed = 0;
            let batchIndex = 0;
            let inBatch = 0;
            const makeBar = (cur, max, w = 12) => {
                const filled = Math.round((cur / Math.max(1, max)) * w);
                return `${"█".repeat(filled)}${"░".repeat(Math.max(0, w - filled))}`;
            };
            const modeLabel = perCat > 0 ? `${perCat}/chủ đề` : "FULL";
            logBot(
                "PREWARM",
                `Bắt đầu pre-warm ${modeLabel}: ${total} video (${totalBatches} khối × ${batchSize} video • cách ${intervalMs / 1000}s/video • nghỉ ${batchDelayMs / 1000}s giữa khối)`,
                ANSI.cyan
            );

            const scheduleNext = (delayMs) => {
                if (this.prewarmStopped || !queue.length) return;
                this.prewarmTimer = setTimeout(() => {
                    this.prewarmTimer = null;
                    step().catch(() => {});
                }, delayMs);
                this.prewarmTimer.unref?.();
            };

            const step = async () => {
                if (this.prewarmStopped || this.prewarming) return;
                // Bỏ qua các URL đã được cache trong lúc chạy (ví dụ người dùng vừa gọi lệnh)
                let item = null;
                while (queue.length && !item) {
                    const candidate = queue.shift();
                    if (candidate && !this.mediaCache[candidate.url]) {
                        item = candidate;
                    } else if (candidate) {
                        done++;
                        succeeded++;
                    }
                }
                if (!item) {
                    if (!queue.length) {
                        logBot("PREWARM", `[${makeBar(total, total)}] 100% — Hoàn tất pre-warm ${modeLabel}! (${succeeded} OK, ${failed} lỗi)`, ANSI.green);
                    }
                    return;
                }

                if (inBatch === 0) {
                    batchIndex++;
                    const remainInBatch = Math.min(batchSize, queue.length + 1);
                    logBot("PREWARM", `── Khối ${batchIndex}/${totalBatches} (${remainInBatch} video) ──`, ANSI.magenta);
                }

                this.prewarming = true;
                const idx = done + 1;
                let tempPath = null;
                try {
                    const tempDir = path.join(__dirname, "temp");
                    fs.mkdirSync(tempDir, { recursive: true });
                    tempPath = path.join(tempDir, `pw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp4`);
                    logBot("PREWARM", `[${idx}/${total}] ⬇ Đang tải [${item.category}]…`, ANSI.cyan);

                    let buf = null;
                    let lastDlErr = null;
                    for (let attempt = 1; attempt <= 2; attempt++) {
                        try {
                            const resDl = await fetch(item.url, { signal: AbortSignal.timeout(45000) });
                            if (!resDl.ok) throw new Error(`HTTP ${resDl.status}`);
                            buf = Buffer.from(await resDl.arrayBuffer());
                            break;
                        } catch (dlErr) {
                            lastDlErr = dlErr;
                            const detail = dlErr?.cause?.code || dlErr?.cause?.message || dlErr?.message || "unknown";
                            const isPermanentHttp = /^HTTP (400|401|403|404|410)\b/.test(dlErr?.message || "");
                            if (attempt < 2 && !isPermanentHttp) {
                                logBot("PREWARM", `[${idx}/${total}] ↻ Lỗi tải (${detail}), thử lại…`, ANSI.yellow);
                                await new Promise((r) => setTimeout(r, 3000));
                            } else {
                                throw new Error(detail === dlErr?.message ? detail : `${dlErr.message} (${detail})`);
                            }
                        }
                    }
                    if (!buf) throw lastDlErr || new Error("Tải rỗng");
                    if (buf.byteLength > 25 * 1024 * 1024) throw new Error(">25MB");
                    fs.writeFileSync(tempPath, buf);
                    const mb = (buf.byteLength / 1024 / 1024).toFixed(2);
                    logBot("PREWARM", `[${idx}/${total}] ⬆ Đang upload [${item.category}] (${mb} MB) lên Facebook…`, ANSI.blue);

                    const res = await this.api.sendAttachment(tempPath, this.botID, { uploadOnly: true });
                    if (res?.mediaID) {
                        this.mediaCache[item.url] = String(res.mediaID);
                        saveMediaCache(this.mediaCache);
                        done++;
                        succeeded++;
                        const pct = Math.round((done / total) * 100);
                        logBot("PREWARM", `[${makeBar(done, total)}] ${pct}% (${done}/${total}) ✔ Đã cache [${item.category}] ${res.mediaID}`, ANSI.green);
                    } else {
                        done++;
                        failed++;
                        logBot("PREWARM WARN", `[${idx}/${total}] [${item.category}] Không nhận được mediaID`, ANSI.yellow);
                    }
                } catch (err) {
                    done++;
                    failed++;
                    logBot("PREWARM WARN", `[${idx}/${total}] [${item.category}] ${err.message}`, ANSI.yellow);
                } finally {
                    this.prewarming = false;
                    inBatch++;
                    if (tempPath && fs.existsSync(tempPath)) {
                        try { fs.unlinkSync(tempPath); } catch {}
                    }
                    if (!queue.length) {
                        logBot("PREWARM", `[${makeBar(total, total)}] 100% — Hoàn tất pre-warm ${modeLabel}! (${succeeded} OK, ${failed} lỗi)`, ANSI.green);
                    } else if (inBatch >= batchSize) {
                        inBatch = 0;
                        logBot("PREWARM", `⏸ Xong khối ${batchIndex}/${totalBatches} — nghỉ ${batchDelayMs / 1000}s trước khối tiếp theo…`, ANSI.gray);
                        scheduleNext(batchDelayMs);
                    } else {
                        scheduleNext(intervalMs);
                    }
                }
            };

            scheduleNext(8000);
        },

        attachListener(listener, watcherOptions = {}) {
            if (listener?.api) this.api = listener.api;
            if (!this.schedulerTimer) {
                this.schedulerTimer = startTimeGreetingScheduler(this);
            }
            const config = getConfig();
            if (!this.groupWatcher && this.cookie && config.groupWatcherEnabled !== false) {
                this.groupWatcher = startGroupWatcher(this, this.cookie, {
                    ...watcherOptions,
                    intervalMs: config.groupWatcherIntervalMs ?? 3000
                });
            }
            this.startPrewarm(config);
            logBot(
                "BOT READY",
                `Đã nạp ${this.commands.size} lệnh | Prefix mặc định: "${config.PREFIX || "!"}" | Bot UID: ${this.botID || "—"}`,
                ANSI.green
            );
        },

        stop() {
            if (this.schedulerTimer) {
                clearInterval(this.schedulerTimer);
                this.schedulerTimer = null;
            }
            if (this.groupWatcher) {
                this.groupWatcher.stop();
                this.groupWatcher = null;
            }
            this.prewarmStopped = true;
            if (this.prewarmTimer) {
                clearTimeout(this.prewarmTimer);
                this.prewarmTimer = null;
            }
            flushChecktt();
            flushEconomy();
        },

        async handleEvent(event) {
            if (!event) return;

            // Nhận API tự động nếu fb6 phát event type="api"
            if (event.type === "api" && event.api) {
                this.api = event.api;
                return;
            }

            if (!this.api) return;

            // 1. Sự kiện thả cảm xúc dislike (😡/😠/😢/👎/❌/🗑️) -> gỡ tin nhắn của Bot
            if (event.type === "message_reaction" || event.type === "reaction") {
                const config = getConfig();
                if (config.reactDislikeToUnsend !== false) {
                    const reaction = String(event.reaction || event.emoji || "").trim();
                    const senderID = String(event.userID || event.senderID || "");
                    if (reaction && this.isDislikeEmoji(reaction) && senderID !== String(this.botID)) {
                        const targetMsgID = event.messageID ? String(event.messageID) : null;
                        if (!targetMsgID) return;
                        if (this.hasBotMessage(event.threadID, targetMsgID)) {
                            try {
                                await this.api.unsendMessage(targetMsgID, {
                                    threadID: event.threadID,
                                    isGroup: Boolean(event.isGroup),
                                    isE2EE: Boolean(event.isE2EE)
                                });
                                this.forgetBotMessage(event.threadID, targetMsgID);
                                logBot("GỠ TIN (REACTION)", `Đã thu hồi tin nhắn ${targetMsgID} theo cảm xúc ${reaction}`, ANSI.yellow);
                            } catch (err) {
                                logBot("GỠ TIN LỖI", `Không thể thu hồi ${targetMsgID}: ${err.message}`, ANSI.red);
                            }
                        } else if (event.senderID && String(event.senderID) === String(this.botID)) {
                            // Trường hợp tin nhắn bot gửi trước khi !rs nên không còn trong RAM sentMessages
                            try {
                                await this.api.unsendMessage(targetMsgID, {
                                    threadID: event.threadID,
                                    isGroup: Boolean(event.isGroup),
                                    isE2EE: Boolean(event.isE2EE)
                                });
                                logBot("GỠ TIN (REACTION)", `Đã thu hồi tin nhắn ${targetMsgID} theo cảm xúc ${reaction}`, ANSI.yellow);
                            } catch (err) {
                                logBot("GỠ TIN LỖI", `Không thể thu hồi ${targetMsgID}: ${err.message}`, ANSI.red);
                            }
                        }
                    }
                }
                return;
            }

            // 2. Sự kiện thành viên mới tham gia nhóm
            if (
                (event.type === "event" && event.logMessageType === "log:subscribe") ||
                event.type === "subscribe" ||
                event.type === "participant_added"
            ) {
                if (event.messageID) {
                    if (this.hasSeenMessage(event.messageID)) return;
                    this.markMessageSeen(event.messageID);
                }
                const anti = getAntiConfig(event.threadID);
                if (anti.antijoin && event.isGroup) {
                    const added = event.logMessageData?.addedParticipants || [];
                    for (const p of added) {
                        const uid = String(p?.userFbId || p?.id || "");
                        if (!uid || uid === String(this.botID) || isDeveloper(uid) || isAdmin(uid)) continue;
                        try {
                            await this.api.removeUserFromGroup(uid, String(event.threadID));
                            logBot("ANTIJOIN", `Đã tự kick ${uid} khỏi ${event.threadID}`, ANSI.yellow);
                        } catch {}
                    }
                    return;
                }
                await handleMemberJoin(this, event);
                return;
            }

            // 2b. Sự kiện thành viên rời nhóm (antiout tự kéo lại nếu tự ý rời)
            if (event.type === "event" && event.logMessageType === "log:unsubscribe" && event.isGroup) {
                const anti = getAntiConfig(event.threadID);
                const leftID = String(event.logMessageData?.leftParticipantFbId || "");
                const actorID = String(event.author || event.senderID || "");
                if (anti.antiout && leftID && leftID !== String(this.botID) && (!actorID || actorID === leftID)) {
                    try {
                        await this.api.addUserToGroup(leftID, String(event.threadID));
                        logBot("ANTIOUT", `Đã tự kéo lại ${leftID} vào ${event.threadID}`, ANSI.yellow);
                    } catch {}
                }
                return;
            }

            // 3. Chỉ xử lý tin nhắn từ người khác (tránh tự lặp lại chính mình)
            if (event.type !== "message" && event.type !== "message_reply") return;
            if (!event.threadID || !event.senderID) return;
            if (this.botID && String(event.senderID) === String(this.botID)) return;

            // Bỏ qua tin nhắn cũ trước lúc bot khởi động (tránh gửi dồn dập khi vừa !rs)
            if (event.timestamp != null) {
                const evTs = Number(event.timestamp);
                if (Number.isFinite(evTs) && evTs > 0 && evTs < this.startedAt - 3000) {
                    return;
                }
            }

            // Chống xử lý trùng nếu cả Lightspeed và Group Watcher cùng nhận 1 tin nhắn
            if (event.messageID) {
                if (this.hasSeenMessage(event.messageID)) return;
                this.markMessageSeen(event.messageID);
            }

            const config = getConfig();
            if (config.allowDirectMessage === false && !event.isGroup) return;

            const threadID = String(event.threadID);
            this.activeThreads.add(threadID);

            // Ghi nhận tương tác theo tuần cho lệnh !checktt (chỉ nhóm, đã dedup & loại trừ bot)
            if (event.isGroup) {
                recordInteraction(threadID, event.senderID);
            }

            const body = typeof event.body === "string" ? event.body : "";
            const trimmed = body.trim();
            const lower = trimmed.toLowerCase();
            const prefix = getPrefix(threadID);
            const sendOpts = {
                isGroup: Boolean(event.isGroup),
                ...(event.isE2EE ? { isE2EE: true } : {})
            };

            const reply = (text) => this.sendTracked(text, threadID, event.messageID || null, sendOpts);
            const replyMedia = (url, text = "") => this.sendMediaTracked(url, text, threadID, event.messageID || null, sendOpts);
            const replyFile = (filePath, text = "", extraOpts = {}) =>
                this.sendFileTracked(filePath, text, threadID, event.messageID || null, { ...sendOpts, ...extraOpts });
            const isReplyToBot = Boolean(
                event.messageReply?.messageID &&
                (String(event.messageReply.senderID || "") === String(this.botID) ||
                 this.hasBotMessage(threadID, event.messageReply.messageID))
            );

            const ctx = {
                api: this.api,
                bot: this,
                botID: this.botID,
                event,
                prefix,
                args: [],
                cmdName: "",
                isReplyToBot,
                reply,
                replyMedia,
                replyFile,
                getUserName: (uid) => this.getUserName(uid)
            };

            // Tự động thả icon troll nếu người gửi nằm trong danh sách troll của nhóm
            handleTrollReaction(this.api, event, this.botID).catch(() => {});
            // Xử lý chế độ AFK (tự gỡ khi nhắn lại, tự nhắc khi bị tag/reply)
            handleAFKEvent(ctx).catch(() => {});

            if (!trimmed) return;

            // 0. Xử lý người dùng reply chọn số (1-10) cho lệnh sing / ytb
            const pendingReply = this.findPendingReply(event);
            if (pendingReply) {
                const replyCmd = this.commands.get(pendingReply.commandName);
                if (replyCmd && typeof replyCmd.handleReply === "function") {
                    try {
                        return await replyCmd.handleReply({ ...ctx, cmdName: replyCmd.name, args: [] }, pendingReply);
                    } catch (err) {
                        logBot(`LỖI REPLY ${replyCmd.name}`, err.message, ANSI.red);
                        return reply(`❌ Lỗi: ${err.message}`);
                    }
                }
            }

            // 0b. Xử lý người dùng reply tin nhắn thông báo (!noti) -> chuyển tiếp về DM Developer
            const notiRecord = this.findNotiMessage(event);
            if (notiRecord && !isDeveloper(event.senderID)) {
                const notiCmd = this.commands.get("noti");
                if (notiCmd && typeof notiCmd.handleReply === "function") {
                    try {
                        return await notiCmd.handleReply({ ...ctx, cmdName: "noti", args: [] }, notiRecord);
                    } catch (err) {
                        logBot("LỖI PHẢN HỒI NOTI", err.message, ANSI.red);
                    }
                }
            }

            // A. Xử lý lệnh Media KHÔNG CẦN PREFIX (gai, ff, anime, sad, trai...)
            const noPrefixAlias = this.aliases.get(lower) || lower;
            const noPrefixCmd = this.commands.get(noPrefixAlias);
            if (noPrefixCmd && (noPrefixCmd.category === "Phương tiện" || noPrefixCmd.noPrefix) && noPrefixCmd.name !== "ytb") {
                try {
                    logBot("NO-PREFIX", `[${threadID} | ${event.senderID}] ${trimmed}`, ANSI.cyan);
                    return await noPrefixCmd.execute({ ...ctx, cmdName: noPrefixCmd.name, args: [] });
                } catch (err) {
                    logBot("LỖI NO-PREFIX", err.message, ANSI.red);
                    return reply(`❌ Lỗi: ${err.message}`);
                }
            }

            // B. Khi chỉ gõ mỗi prefix (VD: "!")
            if (trimmed === prefix) {
                logBot("PREFIX ONLY", `[${threadID} | ${event.senderID}]`, ANSI.cyan);
                return await handlePrefixOnly(ctx);
            }

            // C. Nếu KHÔNG bắt đầu bằng prefix -> kiểm tra Bot AI & Auto chào
            if (!trimmed.startsWith(prefix)) {
                if (await handleBotChat(ctx)) return;
                if (await handleAutoGreeting(ctx)) return;
                return;
            }

            const afterPrefix = trimmed.slice(prefix.length);

            // D. Gõ 2 lần prefix (VD: "!!", "!!help")
            if (trimmed.startsWith(prefix + prefix) || afterPrefix.trim().startsWith(prefix)) {
                return await handleWrongCommand(ctx, { prefix, isDoublePrefix: true });
            }

            const args = afterPrefix.trim().split(/\s+/);
            const rawCmdName = args.shift()?.toLowerCase();
            if (!rawCmdName) return await handlePrefixOnly(ctx);

            const actualName = this.aliases.get(rawCmdName) || rawCmdName;
            const command = this.commands.get(actualName);

            if (!command) {
                return await handleWrongCommand(ctx, { cmdName: rawCmdName, prefix, isDoublePrefix: false });
            }

            const settings = getSettings();
            const senderID = String(event.senderID);
            const isBotAdmin = isAdmin(senderID);

            if (settings.adminOnly && !isBotAdmin) {
                return reply("⛔ Bot đang ở chế độ Admin Only, chỉ Admin Bot mới được dùng!");
            }

            if (settings.qtvOnly && !(await checkPermission(this.api, threadID, senderID, 1))) {
                return reply("⛔ Bot đang ở chế độ QTV Only, chỉ QTV nhóm hoặc Admin Bot mới được dùng!");
            }

            const requiredLevel = command.permissions || 0;
            if (requiredLevel > 0) {
                const allowed = await checkPermission(this.api, threadID, senderID, requiredLevel);
                if (!allowed) {
                    const deniedLines = [
                        `⛔ Có cái nịt quyền mà đòi xài lệnh này 🤡\n(Yêu cầu: ${ROLE_NAMES[requiredLevel] || requiredLevel})`,
                        `⛔ M tuổi gì mà đòi bấm lệnh của ${ROLE_NAMES[requiredLevel] || requiredLevel}?!`,
                        `⛔ Ngồi yên xem thôi cưng, lệnh này dành cho ${ROLE_NAMES[requiredLevel] || requiredLevel} 😎`
                    ];
                    return reply(deniedLines[Math.floor(Math.random() * deniedLines.length)]);
                }
            }

            // Kiểm tra Cooldown
            if (!this.cooldowns.has(command.name)) {
                this.cooldowns.set(command.name, new Map());
            }
            const timestamps = this.cooldowns.get(command.name);
            const cooldownMs = (command.cooldown || 1) * 1000;
            const now = Date.now();
            if (timestamps.has(senderID) && !isBotAdmin) {
                const expire = timestamps.get(senderID) + cooldownMs;
                if (now < expire) {
                    const left = ((expire - now) / 1000).toFixed(1);
                    return reply(`⏳ Vui lòng chờ ${left}s để tiếp tục dùng lệnh ${prefix}${command.name}!`);
                }
            }
            timestamps.set(senderID, now);
            setTimeout(() => {
                if (timestamps.get(senderID) === now) timestamps.delete(senderID);
            }, cooldownMs).unref?.();

            logBot("LỆNH", `[${threadID} | ${senderID}] ${prefix}${rawCmdName}${args.length ? " " + args.join(" ") : ""}`, ANSI.magenta);

            try {
                await command.execute({ ...ctx, cmdName: rawCmdName, args });
            } catch (err) {
                logBot(`LỖI ${prefix}${rawCmdName}`, err.message, ANSI.red);
                await reply(`❌ Đã xảy ra lỗi khi thực thi lệnh: ${err.message}`).catch(() => {});
            }
        }
    };

    bot.loadCommands();
    return bot;
}

module.exports = { createBot };
