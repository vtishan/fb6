const fs = require("node:fs");
const path = require("node:path");
const { getConfig, getSettings, getPrefix, isAdmin } = require("./utils/settings");
const { checkPermission, ROLE_NAMES } = require("./utils/permissions");
const { handleTrollReaction } = require("./utils/trollManager");
const { handleAutoGreeting } = require("./utils/autoGreeting");
const { startTimeGreetingScheduler } = require("./utils/timeGreeting");
const { handleBotChat } = require("./utils/beAnhAI");
const { handleMemberJoin } = require("./utils/welcome");
const { handlePrefixOnly, handleWrongCommand } = require("./commands/general/sailenh");
const { logBot, ANSI } = require("./utils/format");

const DISLIKE_EMOJIS = new Set(["👎", "👎🏻", "👎🏼", "👎🏽", "👎🏾", "👎🏿", "❌", "🗑️"]);
const MAX_TRACKED_MESSAGES = 30;

function extractBotIDFromCookie(cookie) {
    const match = String(cookie || "").match(/(?:^|;\s*)c_user=(\d+)/);
    return match ? match[1] : null;
}

function createBot(options = {}) {
    const bot = {
        api: options.api || null,
        botID: options.botID || extractBotIDFromCookie(options.cookie),
        commands: new Map(),
        aliases: new Map(),
        cooldowns: new Map(),
        activeThreads: new Set(),
        sentMessages: new Map(), // threadID -> string[] (tin nhắn bot vừa gửi)
        userNameCache: new Map(),
        schedulerTimer: null,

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

        async sendTracked(text, threadID, replyToMessageID = null, sendOpts = {}) {
            if (!this.api) throw new Error("API Messenger chưa sẵn sàng.");
            const res = await this.api.sendMessage(text, threadID, replyToMessageID, sendOpts);
            if (res?.messageID) this.trackBotMessage(threadID, res.messageID);
            return res;
        },

        async sendMediaTracked(mediaUrl, text, threadID, replyToMessageID = null, sendOpts = {}) {
            if (!this.api) throw new Error("API Messenger chưa sẵn sàng.");
            if (typeof this.api.sendAttachment === "function" && mediaUrl) {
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

                    const resDownload = await fetch(mediaUrl, { signal: AbortSignal.timeout(30000) });
                    if (!resDownload.ok) throw new Error(`Tải video thất bại (HTTP ${resDownload.status})`);
                    const maxBytes = 25 * 1024 * 1024;
                    const buf = Buffer.from(await resDownload.arrayBuffer());
                    if (buf.byteLength > maxBytes) throw new Error("Video vượt quá 25MB.");
                    fs.writeFileSync(tempPath, buf);
                    logBot("MEDIA", `Đã tải ${path.basename(tempPath)} (${(buf.byteLength / 1024 / 1024).toFixed(2)} MB)`, ANSI.cyan);

                    const res = await this.api.sendAttachment(tempPath, threadID, {
                        ...sendOpts,
                        text: text || undefined,
                        replyToMessageID: replyToMessageID || undefined
                    });
                    if (res?.messageID) this.trackBotMessage(threadID, res.messageID);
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

        attachListener(listener) {
            if (listener?.api) this.api = listener.api;
            if (!this.schedulerTimer) {
                this.schedulerTimer = startTimeGreetingScheduler(this);
            }
            logBot(
                "BOT READY",
                `Đã nạp ${this.commands.size} lệnh | Prefix mặc định: "${getConfig().PREFIX || "!"}" | Bot UID: ${this.botID || "—"}`,
                ANSI.green
            );
        },

        stop() {
            if (this.schedulerTimer) {
                clearInterval(this.schedulerTimer);
                this.schedulerTimer = null;
            }
        },

        async handleEvent(event) {
            if (!event) return;

            // Nhận API tự động nếu fb6 phát event type="api"
            if (event.type === "api" && event.api) {
                this.api = event.api;
                return;
            }

            if (!this.api) return;

            // 1. Sự kiện thả cảm xúc dislike (👎/❌/🗑️) -> gỡ tin nhắn của Bot
            if (event.type === "message_reaction" || event.type === "reaction") {
                const config = getConfig();
                if (config.reactDislikeToUnsend !== false) {
                    const reaction = String(event.reaction || event.emoji || "").trim();
                    const senderID = String(event.userID || event.senderID || "");
                    if (reaction && DISLIKE_EMOJIS.has(reaction) && senderID !== String(this.botID)) {
                        const targetMsgID = event.messageID;
                        if (targetMsgID && this.hasBotMessage(event.threadID, targetMsgID)) {
                            try {
                                await this.api.unsendMessage(targetMsgID, {
                                    threadID: event.threadID,
                                    isGroup: Boolean(event.isGroup),
                                    isE2EE: Boolean(event.isE2EE)
                                });
                                this.forgetBotMessage(event.threadID, targetMsgID);
                                logBot("GỠ TIN (REACTION)", `Đã thu hồi tin nhắn ${targetMsgID} theo cảm xúc ${reaction}`, ANSI.yellow);
                            } catch {}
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
                await handleMemberJoin(this, event);
                return;
            }

            // 3. Chỉ xử lý tin nhắn từ người khác (tránh tự lặp lại chính mình)
            if (event.type !== "message" && event.type !== "message_reply") return;
            if (!event.threadID || !event.senderID) return;
            if (this.botID && String(event.senderID) === String(this.botID)) return;

            const config = getConfig();
            if (config.allowDirectMessage === false && !event.isGroup) return;

            const threadID = String(event.threadID);
            this.activeThreads.add(threadID);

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
                getUserName: (uid) => this.getUserName(uid)
            };

            // Tự động thả icon troll nếu người gửi nằm trong danh sách troll của nhóm
            handleTrollReaction(this.api, event, this.botID).catch(() => {});

            if (!trimmed) return;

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
                    return reply(`⛔ Bạn không đủ quyền để dùng lệnh này!\n(Yêu cầu: ${ROLE_NAMES[requiredLevel] || requiredLevel})`);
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
