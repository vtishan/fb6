const cotThreadInfo = ["name", "isGroup", "isE2EE", "threadType", "timestamp", "snippet", "imageSrc", "folder",
  "unreadCount", "messageCount", "muteUntil", "emoji", "color", "approvalMode", "joinableLink"];

function ghiThreadGraph(tx, record, { listed = false, e2ee = false } = {}) {
  const { threadID, fields, participants, complete, admins, nicknames } = record;
  const old = tx.doc("thread", threadID);
  const versions = tx.docPhienBan("thread", threadID);
  if (old.deleted && tx.moiHon(versions.deleted)) return;
  tx.ghi("thread", threadID, { ...fields, deleted: false,
    ...(listed && { listedEpoch: tx.epoch, hidden: false }) });
  if (!e2ee && old.e2eeDetails) return;
  const byID = new Map(participants.map((person, position) => [person.userID, { ...person, position }]));
  const daThayThanhVien = tx.moiHon(versions.memberReset);
  for (const [id, member] of tx.thanhVien(threadID)) {
    if (complete && !daThayThanhVien && !byID.has(id)) tx.ghi("member", threadID, { present: false, admin: null, nickname: null }, id);
    if (!complete && member.present && !byID.has(id) && (admins || nicknames)) byID.set(id, { userID: id });
  }
  for (const [id, { name, username, photoUrl, role, isAddressable, position }] of byID) {
    if (!daThayThanhVien || tx.doc("member", threadID, id).present) {
      tx.ghi("member", threadID, { present: position == null ? undefined : true, admin: admins?.has(id), role, isAddressable,
        position: complete ? position : undefined,
        nickname: nicknames ? (Object.hasOwn(nicknames, id) ? nicknames[id] : null) : undefined }, id);
    }
    if (!e2ee) tx.ghi("contact", id, { name, username, photoUrl });
  }
  if (complete) tx.ghi("thread", threadID, { membersComplete: true, memberReset: true,
    memberEpoch: admins || !fields.isGroup ? tx.epoch : null });
}

function docThreadKho(kho, threadID, e2ee = false, fields = kho.doc("thread", threadID)) {
  return docThreadsKho(kho, [threadID], e2ee, new Map([[threadID, fields]]))[0];
}

function docThreadsKho(kho, ids, e2ee = false, records = kho.docNhieu("thread", ids)) {
  const byThread = new Map(), users = new Set();
  for (const id of ids) {
    const fields = records.get(id);
    if (!fields || fields.deleted || Object.keys(fields).length === 0) continue;
    byThread.set(id, []);
    if (!fields.name && !fields.isGroup) users.add(id);
  }
  for (const [id, member, fields] of kho.docThanhVienTrang([...byThread.keys()])) {
    byThread.get(id).push([member, JSON.parse(fields)]);
    if (!e2ee) users.add(member);
  }
  const contacts = kho.docNhieu("contact", [...users]);
  return ids.map((id) => byThread.has(id) ? xuatThread(id, records.get(id), byThread.get(id), contacts, e2ee) : null);
}

function xuatThread(threadID, fields, members, contacts, e2ee) {
  members.sort(([idA, a], [idB, b]) => (a.position ?? Infinity) - (b.position ?? Infinity) ||
    (idA < idB ? -1 : idA > idB ? 1 : 0));
  const participantIDs = [], adminIDs = [], participants = [], nicknames = [];
  for (const [userID, member] of members) {
    participantIDs.push(userID);
    if (member.admin === true) adminIDs.push(userID);
    if (e2ee) {
      participants.push({ userID, role: member.role ?? null, isAddressable: member.isAddressable ?? null });
    } else {
      const { name = null, username = null, photoUrl = null } = contacts.get(userID) ?? {};
      participants.push({ userID, name, username, photoUrl });
      if (member.nickname != null) nicknames.push([userID, member.nickname]);
    }
  }
  const name = fields.name || (!fields.isGroup && contacts.get(threadID)?.name) || null;
  const shared = { threadID, name, threadName: name, isGroup: fields.isGroup ?? false,
    isE2EE: fields.isE2EE ?? false, participantIDs, participants, adminIDs };
  if (e2ee) return { ...shared, creatorID: fields.creatorID ?? null, createdAt: fields.createdAt ?? null };
  return { ...Object.fromEntries(cotThreadInfo.map((key) => [key, fields[key] ?? null])), ...shared,
    nicknames: Object.fromEntries(nicknames) };
}

module.exports = { cotThreadInfo, ghiThreadGraph, docThreadKho, docThreadsKho };
