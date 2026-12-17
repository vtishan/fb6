const { docIDSo } = require("../job/arguments");
const { taiChung } = require("../job/read");

async function taiTruongThread(phien, id, signal) {
  const threadID = docIDSo(id, "threadID");
  if (!phien?.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
  const [node] = await taiChung(phien, "thread-fields", [threadID], async ([id], signalHTTP) => {
    const { data } = await phien.httpMessenger.graphql("MessengerThreadsQuery", "28434757846177098", {
      id, message_limit: 0, before: null, load_messages: false, load_delivery_receipts: false,
      load_read_receipts: false, threadlistViewFieldsOnly: false,
    }, signalHTTP);
    const node = data?.message_thread;
    if (docKhoaThread(node)?.threadID !== id) throw new Error("Messenger không trả thông tin đoạn chat đã yêu cầu.");
    return new Map([[id, node]]);
  }, signal);
  return node;
}

function docKhoaThread(node) {
  const { thread_fbid, other_user_id } = node?.thread_key ?? {};
  const id = thread_fbid || other_user_id;
  if (!id || (typeof id === "number" && !Number.isSafeInteger(id))) return null;
  return {
    threadID: String(id), isGroup: node.thread_type === "GROUP" || Boolean(thread_fbid && !other_user_id),
    isE2EE: /^(?:ENCRYPTED|TINCAN)/.test(node.thread_type ?? ""),
  };
}

const docAdmins = (node) => (node.thread_admins ?? []).map((admin) => admin?.id ?? admin).filter(Boolean).map(String);
const docNicknames = (custom) => Object.fromEntries((custom?.participant_customizations ?? [])
  .filter((dong) => dong?.participant_id != null)
  .map(({ participant_id, nickname }) => [String(participant_id), nickname ?? ""]));
const linkBiTat = (mode) => [false, 0, "0"].includes(mode);

function docCotGraph(node) {
  const { customization_info: tuyChinh, last_message: tin, joinable_mode: moi } = node;
  return {
    threadType: node.thread_type ?? null, timestamp: node.updated_time_precise == null ? null : String(node.updated_time_precise),
    snippet: tin?.nodes?.[0]?.snippet ?? null, imageSrc: node.image?.uri ?? null,
    folder: node.folder ?? null, unreadCount: node.unread_count ?? null, messageCount: node.messages_count ?? null,
    muteUntil: node.mute_until ?? null, emoji: tuyChinh?.emoji ?? null, color: tuyChinh?.outgoing_bubble_color ?? null,
    approvalMode: node.approval_mode ?? null, joinableLink: linkBiTat(moi?.mode) ? null : moi?.link ?? node.joinable_link ?? null,
  };
}

function docThongTinThread(node) {
  const khoa = docKhoaThread(node);
  if (!khoa) return null;
  const participants = (node.all_participants?.nodes ?? []).flatMap((hang) => {
    const messaging_actor = hang?.messaging_actor;
    if (!messaging_actor?.id) return [];
    return [{
      userID: String(messaging_actor.id), name: messaging_actor.name ?? null,
      username: messaging_actor.username ?? null, photoUrl: messaging_actor.big_image_src?.uri ?? null,
    }];
  });
  const name = node.name || participants.find(({ userID }) => userID === khoa.threadID)?.name || null;
  return {
    ...khoa, name, threadName: name, ...docCotGraph(node),
    participantIDs: participants.map(({ userID }) => userID), participants, adminIDs: docAdmins(node),
    nicknames: docNicknames(node.customization_info),
  };
}

const truongGraph = Object.entries({ name: "name", threadType: "thread_type", timestamp: "updated_time_precise", snippet: "last_message",
  imageSrc: "image", folder: "folder", unreadCount: "unread_count", messageCount: "messages_count",
  muteUntil: "mute_until", approvalMode: "approval_mode" });

function docThreadGraph(node) {
  const khoa = docKhoaThread(node);
  if (!khoa) return null;
  const { threadID, isGroup, isE2EE } = khoa;
  const info = docCotGraph(node);
  const fields = { isGroup, isE2EE: isE2EE || info.folder?.toUpperCase() === "E2EE_CUTOVER" };
  for (const [field, source] of truongGraph) {
    if (Object.hasOwn(node, source)) fields[field] = field === "name" ? node.name : info[field];
  }
  const custom = node.customization_info;
  if (custom === null || Object.hasOwn(custom ?? {}, "emoji")) fields.emoji = info.emoji;
  if (custom === null || Object.hasOwn(custom ?? {}, "outgoing_bubble_color")) fields.color = info.color;
  const invite = node.joinable_mode;
  if (invite === null || linkBiTat(invite?.mode) || Object.hasOwn(invite ?? {}, "link") || Object.hasOwn(node, "joinable_link")) {
    fields.joinableLink = info.joinableLink;
  }
  const actors = node.all_participants?.nodes;
  const participants = (Array.isArray(actors) ? actors : []).flatMap((node) => {
    const actor = node?.messaging_actor;
    if (!actor?.id) return [];
    const person = { userID: String(actor.id) };
    if (Object.hasOwn(actor, "name")) person.name = actor.name;
    if (Object.hasOwn(actor, "username")) person.username = actor.username;
    if (Object.hasOwn(actor, "big_image_src")) person.photoUrl = actor.big_image_src?.uri ?? null;
    return [person];
  });
  const total = node.all_participants?.count;
  const complete = Array.isArray(actors) && actors.length === participants.length &&
    node.all_participants.page_info?.has_next_page !== true && (total == null || Number(total) === participants.length) &&
    participants.length === new Set(participants.map(({ userID }) => userID)).size;
  return { threadID, fields, participants, complete,
    admins: Array.isArray(node.thread_admins) ? new Set(docAdmins(node)) : null,
    nicknames: custom === null || Array.isArray(custom?.participant_customizations) ? docNicknames(custom) : null };
}

module.exports = { docThongTinThread, docThreadGraph, taiTruongThread };
