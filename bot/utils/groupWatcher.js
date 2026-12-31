const { chuanHoaCookie, taiTrangMessenger, taoHttpMessenger } = require("../../shared/page");
const { taoTin, taoThongTin, ganDeCap } = require("../../shared/delta");
const { logBot, ANSI } = require("./format");

const POLL_INTERVAL_MS = 3000;

/**
 * Theo dõi tin nhắn mới trong các nhóm thường (non-E2EE) qua GraphQL HTTP
 * làm cơ chế dự phòng khi luồng WebSocket Lightspeed không đẩy delta nhóm.
 */
function startGroupWatcher(bot, cookie, options = {}) {
    if (!cookie || cookie === "DAN_COOKIE_CUA_BAN_VAO_DAY") return null;

    const controller = new AbortController();
    const { signal } = controller;
    const onMessage = typeof options.onMessage === "function" ? options.onMessage : null;
    const intervalMs = Math.max(2000, Number(options.intervalMs) || POLL_INTERVAL_MS);

    let http = null;
    let initialized = false;
    let polling = false;
    let timer = null;
    let tickCount = 0;
    const lastThreadTs = new Map(); // threadID -> BigInt timestamp_precise
    const seenIds = new Set();

    async function ensureHttp() {
        if (http) return http;
        const normalized = chuanHoaCookie(cookie);
        const trang = await taiTrangMessenger(normalized, { signal });
        http = taoHttpMessenger(normalized, trang);
        return http;
    }

    async function fetchNewGroupMessages(threadID, prevTs) {
        const client = await ensureHttp();
        const { message_thread: node } = await client.graphqlBatch(
            "MessengerGraphQLThreadFetcher",
            "3449967031715030",
            {
                id: String(threadID),
                message_limit: 6,
                load_messages: true,
                load_read_receipts: false,
                before: null
            },
            signal
        );

        const nodes = Array.isArray(node?.messages?.nodes) ? node.messages.nodes : [];
        const events = [];

        for (const msg of nodes) {
            if (!msg?.message_id) continue;
            if (msg.is_unsent === true || msg.__typename === "UnsentMessage") continue;
            const tsStr = msg.timestamp_precise != null ? String(msg.timestamp_precise) : "0";
            let ts;
            try {
                ts = BigInt(tsStr);
            } catch {
                continue;
            }
            if (ts <= prevTs) continue;

            const messageID = String(msg.message_id);
            const senderID = String(msg.message_sender?.messaging_actor?.id ?? msg.message_sender?.id ?? "");
            if (seenIds.has(messageID) || bot.hasSeenMessage?.(messageID)) continue;

            // Xử lý sự kiện thành viên mới vào nhóm (để gửi lời chào mừng / auto-kick ban)
            if (msg.__typename === "ParticipantsAddedMessage" && Array.isArray(msg.participants_added) && msg.participants_added.length > 0) {
                const ev = {
                    type: "event",
                    logMessageType: "log:subscribe",
                    threadID: String(threadID),
                    senderID: senderID || null,
                    messageID,
                    timestamp: tsStr,
                    isGroup: true,
                    isE2EE: false,
                    logMessageData: {
                        addedParticipants: msg.participants_added
                            .filter((p) => p?.id)
                            .map((p) => ({ userFbId: String(p.id), fullName: p.name || null }))
                    },
                    logMessageBody: msg.snippet || "",
                    source: "group_watcher"
                };
                events.push({ ev, ts });
                continue;
            }

            if (msg.__typename && msg.__typename !== "UserMessage" && !msg.message?.text) continue;
            if (!senderID || senderID === String(bot.botID)) continue;

            const body = msg.message?.text ?? msg.snippet ?? "";
            const mentions = {};
            for (const range of msg.message?.ranges ?? []) {
                const id = range.entity?.id;
                const offset = Number(range.offset);
                const length = Number(range.length);
                if (id != null && Number.isSafeInteger(offset) && offset >= 0 && Number.isSafeInteger(length) && length > 0) {
                    ganDeCap(mentions, body, String(id), offset, length);
                }
            }

            const info = taoThongTin(String(threadID), true, senderID, messageID, tsStr, []);
            const ev = taoTin(info, body, [], mentions);
            ev.isE2EE = false;
            ev.source = "group_watcher";
            events.push({ ev, ts });
        }

        events.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
        return events;
    }

    async function poll() {
        if (polling || signal.aborted || !bot.api) return;
        polling = true;
        try {
            const client = await ensureHttp();
            const data = await client.graphqlBatch(
                "MessengerGraphQLThreadlistFetcher",
                "3426149104143726",
                {
                    limit: 15,
                    before: null,
                    tags: ["INBOX"],
                    includeDeliveryReceipts: false,
                    includeSeqID: false
                },
                signal
            );

            const nodes = Array.isArray(data?.viewer?.message_threads?.nodes)
                ? data.viewer.message_threads.nodes
                : [];

            for (const n of nodes) {
                const groupID = n?.thread_key?.thread_fbid;
                if (!groupID) continue; // Chỉ theo dõi nhóm thường (non-E2EE)
                const threadID = String(groupID);
                const tsRaw = n.updated_time_precise;
                if (!tsRaw) continue;

                let currentTs;
                try {
                    currentTs = BigInt(String(tsRaw));
                } catch {
                    continue;
                }

                if (!initialized) {
                    lastThreadTs.set(threadID, currentTs);
                    continue;
                }

                const prevTs = lastThreadTs.get(threadID);
                if (prevTs === undefined) {
                    lastThreadTs.set(threadID, currentTs);
                    continue;
                }

                if (currentTs <= prevTs) continue;

                lastThreadTs.set(threadID, currentTs);
                const newEvents = await fetchNewGroupMessages(threadID, prevTs);

                for (const { ev } of newEvents) {
                    if (signal.aborted) break;
                    seenIds.add(ev.messageID);
                    if (seenIds.size > 1000) seenIds.delete(seenIds.values().next().value);

                    // Bỏ qua nếu Lightspeed vừa giao trước đó trong tích tắc
                    if (bot.hasSeenMessage?.(ev.messageID)) continue;

                    onMessage?.(ev);
                    await bot.handleEvent(ev).catch((err) => {
                        logBot("GROUP WATCHER ERR", err.message, ANSI.red);
                    });
                }
            }

            if (!initialized) {
                initialized = true;
                logBot("GROUP WATCHER", `Đang theo dõi ${lastThreadTs.size} nhóm thường (mỗi ${intervalMs / 1000}s)`, ANSI.cyan);
            }

            tickCount++;
            // Kiểm tra cảm xúc (auto gỡ tin nhắn bot khi có người thả 😡😠😢👎) mỗi ~9-12s để giảm request thừa
            const reactionEvery = Math.max(1, Math.round(10000 / intervalMs));
            if (tickCount % reactionEvery === 0) for (const threadID of lastThreadTs.keys()) {
                if (signal.aborted) break;
                const recentBotMsgs = bot.getRecentBotMessages?.(threadID, 15) || [];
                if (!recentBotMsgs.length) continue;
                try {
                    const { message_thread: node } = await client.graphqlBatch(
                        "MessengerGraphQLThreadFetcher",
                        "3449967031715030",
                        {
                            id: String(threadID),
                            message_limit: 15,
                            load_messages: true,
                            load_read_receipts: false,
                            before: null
                        },
                        signal
                    );
                    const msgs = Array.isArray(node?.messages?.nodes) ? node.messages.nodes : [];
                    for (const msg of msgs) {
                        const mid = msg?.message_id ? String(msg.message_id) : null;
                        if (!mid || !recentBotMsgs.includes(mid)) continue;
                        const reactions = Array.isArray(msg.message_reactions) ? msg.message_reactions : [];
                        for (const r of reactions) {
                            const emoji = String(r?.reaction || "").trim();
                            const reactorID = String(r?.user?.id || "");
                            if (!emoji || !reactorID || reactorID === String(bot.botID)) continue;
                            if (bot.isDislikeEmoji?.(emoji)) {
                                await bot.handleEvent({
                                    type: "message_reaction",
                                    threadID,
                                    messageID: mid,
                                    userID: reactorID,
                                    reaction: emoji,
                                    isGroup: true,
                                    isE2EE: false
                                });
                                break;
                            }
                        }
                    }
                } catch (err) {
                    if (!signal.aborted) {
                        logBot("REACTION POLL ERR", `[${threadID}] ${err.message}`, ANSI.yellow);
                    }
                }
            }
        } catch (err) {
            if (!signal.aborted) {
                // Nếu fb_dtsg hết hạn hoặc HTML đổi, khởi tạo lại HTTP client ở vòng sau
                if (/fb_dtsg|HTTP 401|HTTP 403/i.test(err.message)) http = null;
            }
        } finally {
            polling = false;
        }
    }

    timer = setInterval(() => {
        poll().catch(() => {});
    }, intervalMs);
    timer.unref?.();

    // Chạy vòng đầu ngay để chốt mốc timestamp hiện tại
    poll().catch(() => {});

    return {
        stop() {
            controller.abort();
            if (timer) {
                clearInterval(timer);
                timer = null;
            }
        }
    };
}

module.exports = { startGroupWatcher };
