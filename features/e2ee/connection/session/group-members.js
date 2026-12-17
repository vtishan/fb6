const { taiChung } = require("../../../models/job/read");

async function taiNhomE2EE(phien, threadID, signal) {
  const [nhom] = await taiChung(phien, "e2ee-group", [threadID], async ([id], signalHTTP) => {
    const duLieu = await phien.httpMessenger.graphql(
      "E2EEMetadataMailboxFetchGroupInfoV4Mutation",
      "27298258619796270",
      { input: { request_type: 0, transport_thread_fbid: id } },
      signalHTTP,
    );
    const nhom = duLieu?.data?.xfb_fetch_group_info_from_mi_v4;
    const hopLe = nhom?.success === true && String(nhom.transport_thread_fbid) === id;
    return new Map([[id, hopLe ? nhom : undefined]]);
  }, signal);
  return nhom;
}

async function layThanhVien(phien, threadID, signal) {
  const nhom = await taiNhomE2EE(phien, threadID, signal);
  if (!Array.isArray(nhom?.participants)) {
    throw new Error("Messenger chưa trả danh sách thành viên nhóm E2EE hợp lệ.");
  }
  const thanhVien = nhom.participants
    .filter((row) => row?.is_addressable !== false)
    .map((row) => String(row?.contact_id));
  if (
    !thanhVien.includes(phien.userID) ||
    thanhVien.some((id) => !/^[1-9]\d{0,19}$/.test(id))
  ) {
    throw new Error("Messenger chưa trả danh sách thành viên nhóm E2EE hợp lệ.");
  }
  return thanhVien;
}

module.exports = { taiNhomE2EE, layThanhVien };
