const lenhTin = new Set(["insertMessage", "upsertMessage", "deleteThenInsertMessage"]);

function* docThuTuc(buoc) {
  const cha = [];
  if (buoc[0] === 5 && typeof buoc[1] === "string") yield buoc;
  for (let i = 0;;) {
    if (i >= buoc.length) {
      if (!cha.length) return;
      i = cha.pop();
      buoc = cha.pop();
      continue;
    }
    const con = buoc[i++];
    if (!Array.isArray(con) || con[0] === 19 || con[0] === 9) continue;
    if (con[0] === 5 && typeof con[1] === "string") yield con;
    cha.push(buoc, i);
    buoc = con;
    i = 0;
  }
}

function thamSo(thuTuc, i) {
  const giaTri = thuTuc?.[i + 2];
  // Opcode 19 giữ nguyên số 64 bit dưới dạng chuỗi.
  if (!Array.isArray(giaTri)) return giaTri;
  if (giaTri[0] === 19) return giaTri[1];
}

function docMa(thuTuc, i) {
  const ma = thamSo(thuTuc, i);
  if (typeof ma === "string") return ma && ma !== "0" ? ma : null;
  return Number.isSafeInteger(ma) && ma > 0 ? String(ma) : null;
}

function laThanhVienHienTai(thuTuc) {
  return thuTuc[1] === "addParticipantIdToGroupThread" &&
    String(thamSo(thuTuc, 11) ?? 0) === "0";
}

module.exports = { docThuTuc, docMa, thamSo, lenhTin, laThanhVienHienTai };
