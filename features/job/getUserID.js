const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, guiJobLightspeed } = require("../models/job");
const { docLenhPhanHoi, kiemTraPhanHoi } = require("../models/lightspeed");
const { docMa, thamSo } = require("../lightspeed/protocol/payload");

module.exports = (context) => taoJob(context, "getUserID", 1, (job, ten) => {
  const { adapter, options } = job;
  if (typeof ten !== "string" || !ten.trim()) throw new TypeError("Cần tên hoặc username để tìm người dùng.");
  const query = ten.trim().replace(/^@(?=\S)/, "");
  if (laAdapter(adapter, "getUserID")) return goiJobAdapter(adapter, "getUserID", [query], options);

  return guiJobLightspeed(job, "30", JSON.stringify(["search_primary", String(Date.now())]), {
    query, supported_types: [1, 2], session_id: null, surface_type: 5,
    include_bot_participant_group_thread_eligibility: 0,
  }, (goi, laPhanHoi) => {
    if (!laPhanHoi) return;
    kiemTraPhanHoi(goi);
    const ketQua = new Map();
    for (const dong of docLenhPhanHoi(goi)) {
      if (dong[1] !== "insertSearchResult" || thamSo(dong, 0) !== query ||
          !["1", "2"].includes(String(thamSo(dong, 3)))) continue;
      const userID = docMa(dong, 23) ?? docMa(dong, 1);
      if (!userID || !/^[1-9]\d*$/.test(userID)) continue;
      ketQua.set(userID, {
        userID, name: thamSo(dong, 5) ?? null, photoUrl: thamSo(dong, 6) ?? null,
        context: thamSo(dong, 8) ?? null, isVerified: thamSo(dong, 12) ?? false,
      });
    }
    return [...ketQua.values()];
  });
});
