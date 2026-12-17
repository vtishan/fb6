const { soDuong } = require("../../../../shared/data");
const { docMa, thamSo } = require("../../protocol/payload");
const { docLoai } = require("../thread-types");
const {
  folderTheoParent, laChuoi, soHoacNull, laBoolean, textSo, maHoacNull, mauHex,
} = require("./fields");

// Vị trí theo LSDeleteThenInsertThread và LSUpdateOrInsertThread trong FaceBook.zip.
const cotThread = {
  deleteThenInsertThread: {
    emoji: 31, color: 33, theme: 34, parent: 35, group: 66,
    invite: 67, link: 68, desc: 64, inviteV2: 71, tags: 82, unreadCount: 89,
  },
  updateOrInsertThread: {
    emoji: 35, color: 37, theme: 38, parent: 39, group: 83,
    invite: 84, link: 85, desc: 70, inviteV2: 91, tags: 102, hidden: 90,
  },
};
const tenFolder = {
  moveThreadToArchivedFolder: "ARCHIVED",
  moveThreadToE2EECutoverFolder: "E2EE_CUTOVER",
  moveThreadToInboxAndUpdateParent: "INBOX",
};

function docThread(lenh, cot, group) {
  const arg = (i) => thamSo(lenh, i);
  const loai = docLoai(arg(9));
  const tenFolderGoc = arg(10);
  const tenFolderChuan = laChuoi(tenFolderGoc)?.toUpperCase();
  let folder = tenFolderChuan;
  if (tenFolderChuan !== "E2EE_CUTOVER") {
    const theoParent = folderTheoParent.get(String(arg(cot.parent)));
    folder = theoParent ?? (tenFolderChuan || (tenFolderGoc === null ? null : undefined));
  }
  const invite = laBoolean(arg(cot.inviteV2)) ?? laBoolean(arg(cot.invite));
  const tags = arg(cot.tags);
  const docCot = (i, doc) => {
    // [9] xóa giá trị khi thay bản ghi. Bản vá từng phần giữ nguyên ô đó.
    if (lenh[1] === "deleteThenInsertThread" && lenh[i + 2]?.[0] === 9) return null;
    return doc(arg(i));
  };
  return {
    ...loai,
    ...(folder === "E2EE_CUTOVER" && { isE2EE: true }),
    name: docCot(3, laChuoi),
    timestamp: textSo(arg(0)),
    snippet: docCot(2, laChuoi),
    imageSrc: docCot(4, laChuoi),
    folder,
    muteUntil: soHoacNull(arg(14)),
    unreadCount: soHoacNull(arg(cot.unreadCount)),
    approvalMode: laBoolean(arg(5)),
    emoji: docCot(cot.emoji, laChuoi),
    color: docCot(cot.color, mauHex),
    themeID: docCot(cot.theme, maHoacNull),
    joinableLink: invite === false ? null : laChuoi(arg(cot.link)),
    invitesEnabled: invite,
    description: docCot(cot.desc, laChuoi),
    readWatermark: maHoacNull(arg(1)),
    isPinned: /^-?\d{1,20}$/.test(String(tags ?? "")) ? Boolean(BigInt(tags) & (1n << 14n)) : undefined,
    hidden: laBoolean(arg(cot.hidden)),
    syncGroup: docMa(lenh, cot.group) ?? group,
    authority: soHoacNull(arg(6)),
  };
}

function ghiThread(tx, id, patch, { listed = false, revive = false } = {}) {
  const old = tx.doc("thread", id);
  if (old.deleted && !revive) return;
  const folder = patch.folder === undefined ? old.folder : patch.folder;
  const timestamp = patch.timestamp === undefined ? old.timestamp : patch.timestamp;
  const isListed = (listed || old.listedEpoch === tx.epoch) && folder && soDuong(timestamp);
  tx.ghi("thread", id, {
    ...patch,
    ...(isListed && { listedEpoch: tx.epoch }),
    ...(revive && { deleted: false }),
  });
}

function thayThread(tx, id, lenh, cot, group) {
  const old = tx.doc("thread", id);
  const patch = docThread(lenh, cot, group);
  if (patch.authority != null && old.authority > patch.authority) return;
  ghiThread(tx, id, patch, { listed: Boolean(patch.folder && patch.timestamp), revive: true });
  return patch;
}

function suaThread(tx, id, lenh) {
  const ten = lenh[1];
  const arg = (i) => thamSo(lenh, i);
  let patch;
  switch (ten) {
    case "verifyThreadExists":
    case "verifyThreadExistsV2":
      if (tx.doc("thread", id).isGroup === undefined) patch = docLoai(arg(1));
      break;
    case "syncUpdateThreadName":
      patch = { name: laChuoi(arg(0)) };
      break;
    case "setThreadImageURL": {
      const url = laChuoi(arg(1) === undefined ? arg(2) : arg(1));
      patch = { imageSrc: url === "" ? null : url };
      break;
    }
    case "updateThreadTheme":
      patch = { themeID: maHoacNull(arg(1)), color: mauHex(arg(2)) };
      break;
    case "updateThreadCustomEmoji":
      patch = { emoji: laChuoi(arg(1)) };
      break;
    case "setNeedsAdminApprovalForNewParticipant":
    case "updateThreadApprovalMode":
      patch = { approvalMode: laBoolean(arg(1)) };
      break;
    case "updateLastActivityTimestamp":
    case "bumpThread":
      patch = { timestamp: textSo(arg(ten === "bumpThread" ? 0 : 1)) };
      break;
    case "updateThreadSnippet":
      if (!arg(7)) patch = { snippet: laChuoi(arg(1)) };
      break;
    default:
      if (Object.hasOwn(tenFolder, ten)) {
        const folder = ten === "moveThreadToInboxAndUpdateParent" && folderTheoParent.get(String(arg(1)));
        ghiThread(tx, id, {
          folder: folder || tenFolder[ten],
          ...(ten === "moveThreadToE2EECutoverFolder" && { isE2EE: true }),
        }, { listed: true });
      }
  }
  if (patch) ghiThread(tx, id, patch);
}

module.exports = { cotThread, thayThread, suaThread };
