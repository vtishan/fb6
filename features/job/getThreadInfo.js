const { laAdapter } = require("../models/job/adapter");
const { jidDichE2EE } = require("../models/e2ee");
const { taiNhomE2EE } = require("../e2ee/connection/session/group-members");
const { taoJob, goiJobAdapter, choJobDoc, taiChung, docID, docIDSo, docDichE2EE } = require("../models/job");
const { docThongTinThread, docThreadGraph, ghiThreadGraph, docThreadKho, cotThreadInfo } = require("../models/thread");

function dichThreadInfo(phien, id, options, fields = phien?.khoHopThu?.doc("thread", id)) {
  return docDichE2EE(phien, id, {
    isGroup: fields?.deleted ? options.isGroup : options.isGroup ?? fields?.isGroup ?? options.isE2EE === true,
    isE2EE: options.isE2EE ?? (!fields?.deleted && fields?.isE2EE === true ? true : undefined),
  }, fields);
}

async function docNhomE2EE(phien, threadID, signal) {
  jidDichE2EE(threadID, true);
  const group = await taiNhomE2EE(phien, threadID, signal);
  if (!group) throw new Error("Messenger không trả thông tin nhóm E2EE.");
  if (!Array.isArray(group.participants) || group.participants.some((row) => !row?.contact_id)) {
    throw new Error("Messenger không trả danh sách thành viên nhóm E2EE.");
  }
  const participants = group.participants.map((row) => ({
    userID: String(row.contact_id), role: row.type ?? null, isAddressable: row.is_addressable ?? null,
  }));
  const adminIDs = participants.filter(({ role }) => ["1", "2", "admin", "superadmin"].includes(String(role).toLowerCase()))
    .map(({ userID }) => userID);
  const name = group.subject_change?.subject ?? null;
  const fields = { name, isGroup: true, isE2EE: true,
    creatorID: group.creator_id == null ? null : String(group.creator_id),
    createdAt: group.creation_ts_ms == null ? null : String(group.creation_ts_ms),
  };
  const admins = new Set(adminIDs);
  return {
    result: { threadID, ...fields, threadName: name, participantIDs: participants.map(({ userID }) => userID), participants, adminIDs },
    record: { threadID, fields: { ...fields, e2eeDetails: true }, participants, complete: true, admins,
      adminsVerified: participants.every(({ role }) => role != null) },
  };
}

function duThongTin(fields, secure, chiLayLink) {
  if (fields.deleted) return false;
  if (chiLayLink) return fields.isGroup === false || (fields.isGroup === true && Object.hasOwn(fields, "joinableLink"));
  if (!fields.membersComplete) return false;
  if (secure) return fields.e2eeDetails === true;
  return cotThreadInfo.every((key) => Object.hasOwn(fields, key) || fields.unavailableDetails?.includes(key));
}

async function taiThread(phien, kho, [threadID], signal, secure) {
  const http = phien.httpMessenger;
  if (!http) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
  const before = kho?.trangThai().revision;
  let result, record;
  if (secure) {
    ({ result, record } = await docNhomE2EE(phien, threadID, signal));
  } else {
    const { message_thread: node } = await http.graphqlBatch("MessengerGraphQLThreadFetcher", "3449967031715030", {
      id: docIDSo(threadID, "threadID"), message_limit: 0, load_messages: false, load_read_receipts: false, before: null,
    }, signal);
    record = docThreadGraph(node);
    if (record?.threadID !== threadID) throw new Error("Messenger không trả thông tin đoạn chat đã yêu cầu.");
    // Giữ riêng các trường bị bỏ qua trong document này và giá trị null có mặt trong phản hồi.
    record.fields.unavailableDetails = cotThreadInfo.filter((key) => !Object.hasOwn(record.fields, key));
    if (!kho) result = docThongTinThread(node);
  }
  signal.throwIfAborted();
  kho?.ghiGiaoDich((tx) => {
    record.fields.isE2EE ||= tx.doc("thread", threadID).isE2EE === true;
    const data = !secure && record.fields.isE2EE && record.fields.isGroup ?
      { ...record, participants: [], complete: false, admins: null, nicknames: null } : record;
    ghiThreadGraph(tx, data, { e2ee: secure });
  }, { before });
  return new Map([[threadID, { record, result }]]);
}

module.exports = (context, chiLayLink = false) => taoJob(context, "getThreadInfo", 1,
  async ({ adapter, phien, options, signal }, thread) => {
    const threadID = docID(thread, "threadID");
    const kho = phien?.khoHopThu;
    let fields = kho?.doc("thread", threadID);
    let { isE2EE, isGroup } = dichThreadInfo(phien, threadID, options, fields);
    if (laAdapter(adapter, "getThreadInfo")) {
      return goiJobAdapter(adapter, "getThreadInfo", [threadID], { ...options, isE2EE, isGroup });
    }

    if (kho && !options.forceRefresh) {
      const sync = options.requireFresh && phien.daDongBoHopThu;
      let fresh = false;
      if (sync) {
        try {
          await choJobDoc(sync, signal);
          fresh = sync === phien.daDongBoHopThu;
        } catch {
          signal?.throwIfAborted();
        }
        fields = kho.doc("thread", threadID);
        ({ isE2EE, isGroup } = dichThreadInfo(phien, threadID, options, fields));
      }
      if (fields.deleted && !options.requireFresh) throw new Error("Đoạn chat đã bị xóa.");
      const scope = fresh && !isE2EE && fields.syncGroup === "1" &&
        fields.memberEpoch === kho.trangThai().epoch &&
        (!fields.isGroup || !kho.coAdminChuaBiet(threadID));
      if (duThongTin(fields, isE2EE && isGroup, chiLayLink) && (!options.requireFresh || (scope && !chiLayLink))) {
        if (chiLayLink) return { isGroup: fields.isGroup, isE2EE: isE2EE || fields.isE2EE === true,
          joinableLink: fields.joinableLink ?? null };
        const saved = docThreadKho(kho, threadID, isE2EE && isGroup, fields);
        return { ...saved, isE2EE: isE2EE || saved.isE2EE };
      }
    }
    if (!phien) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
    let secure = isE2EE && isGroup;
    const tai = (e2ee) => taiChung(phien, e2ee ? "thread-e2ee" : "thread", [threadID],
      (ids, signalHTTP) => taiThread(phien, kho, ids, signalHTTP, e2ee), signal);
    let response;
    try {
      [response] = await tai(secure);
      fields = kho?.doc("thread", threadID) ?? response.record.fields;
      if (!secure && !chiLayLink && fields.isE2EE && fields.isGroup && options.isE2EE !== false) {
        secure = true;
        [response] = await tai(true);
        fields = kho?.doc("thread", threadID) ?? response.record.fields;
      }
    } catch (error) {
      signal?.throwIfAborted();
      if (options.requireFresh || options.forceRefresh) {
        throw new Error(`Không thể xác minh trực tiếp thông tin đoạn chat ${threadID}.`, { cause: error });
      }
      throw error;
    }
    const { record, result } = response;
    const saved = kho && !fields.deleted ? (chiLayLink ? fields : docThreadKho(kho, threadID, secure, fields)) : kho ? null : result;
    if (!saved) throw new Error("Đoạn chat đã bị xóa trong lúc tải thông tin.");
    const verified = chiLayLink ? (record.fields.isE2EE || duThongTin(record.fields, false, true)) :
      record.complete && (!record.fields.isGroup || (record.admins !== null && record.adminsVerified !== false));
    if ((options.requireFresh || options.forceRefresh) &&
        (!verified || (!chiLayLink && kho && (!fields.membersComplete || (saved.isGroup && kho.coAdminChuaBiet(threadID)))))) {
      throw new Error(`Messenger thiếu dữ liệu để xác minh đoạn chat ${threadID}.`);
    }
    return { ...saved, isE2EE: isE2EE || saved.isE2EE };
  });

module.exports.dichThreadInfo = dichThreadInfo;
