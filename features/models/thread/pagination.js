function docTrangThoiGian(cacMuc, { limit, timestamp, beforeID }, coTrangSau) {
  const theoID = new Map();
  for (const muc of cacMuc) {
    if (!muc) continue;
    const id = muc.messageID ?? muc.threadID;
    const moc = Number(muc.timestamp);
    if (timestamp != null && (muc.timestamp == null || !Number.isSafeInteger(moc) || moc > timestamp ||
        (moc === timestamp && (beforeID == null || id.localeCompare(beforeID) >= 0)))) continue;
    theoID.set(id, muc);
  }
  const daSapXep = [...theoID].sort(([idA, a], [idB, b]) =>
    Number(b.timestamp) - Number(a.timestamp) || idB.localeCompare(idA));
  const danhSach = daSapXep.slice(0, limit).map(([, muc]) => muc);
  const cuoi = danhSach.at(-1)?.timestamp ?? null;
  const nextTimestamp = (daSapXep.length > limit || coTrangSau) ? cuoi : null;
  return { danhSach, nextTimestamp, nextID: nextTimestamp == null ? null : daSapXep[danhSach.length - 1]?.[0] ?? null };
}

module.exports = { docTrangThoiGian };
