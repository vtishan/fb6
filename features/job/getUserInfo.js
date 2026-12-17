const { laAdapter } = require("../models/job/adapter");
const { taoJob, goiJobAdapter, taiChung, docIDSo } = require("../models/job");

const cotProfile = ["name", "firstName", "username", "photoUrl", "profileUrl", "gender", "type", "isFriend"];

function xuatProfile(userID, row) {
  if (!row || !cotProfile.some((key) => Object.hasOwn(row, key))) return;
  const { name = null, firstName = null, username = null, photoUrl = null, profileUrl = null,
    gender = null, type = null, isFriend = null } = row;
  return { userID, name, firstName, username, photoUrl, profileUrl, gender, type, isFriend };
}

module.exports = (context) => taoJob(context, "getUserInfo", 1, async ({ adapter, phien, options, signal }, users) => {
  const unique = new Set();
  for (const id of new Set(Array.isArray(users) ? users : [users])) {
    unique.add(docIDSo(id, "userID"));
  }
  const ids = [...unique];
  if (!ids.length) return {};
  if (laAdapter(adapter, "getUserInfo")) {
    return goiJobAdapter(adapter, "getUserInfo", [Array.isArray(users) ? ids : ids[0]], options);
  }

  if (!phien) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
  const kho = phien.khoHopThu;
  const now = Date.now();
  let cached = options.forceRefresh ? undefined : kho?.docNhieu("contact", ids);
  const missing = ids.filter((id) => {
    const row = cached?.get(id);
    return !row || row.httpAt == null || now - row.httpAt >= (phien.userInfoTtlMs ?? kho.profileTTL);
  });
  if (missing.length) {
    const loaded = await taiChung(phien, "profile", missing, async (batch, signalHTTP) => {
      if (!phien.httpMessenger) throw new Error("Phiên HTTP Messenger chưa sẵn sàng.");
      const before = kho?.trangThai().revision;
      const form = Object.fromEntries(batch.map((id, i) => [`ids[${i}]`, id]));
      const goi = await phien.httpMessenger.post("https://www.facebook.com/chat/user_info/", form, signalHTTP, "getUserInfo");
      signalHTTP.throwIfAborted();
      const profiles = goi.payload?.profiles;
      if (!profiles || typeof profiles !== "object" || Array.isArray(profiles)) throw new Error("Messenger không trả thông tin người dùng.");
      const httpAt = Date.now();
      const data = new Map(batch.map((id) => {
        const user = Object.hasOwn(profiles, id) && profiles[id];
        return [id, user && typeof user === "object" ? {
          name: user.name ?? null, firstName: user.firstName ?? null, username: user.vanity || null,
          photoUrl: user.thumbSrc ?? null, profileUrl: user.uri ?? null, gender: user.gender ?? null,
          type: user.type ?? null, isFriend: user.is_friend ?? null, httpAt,
        } : { httpAt }];
      }));
      kho?.ghiGiaoDich((tx) => {
        for (const [id, row] of data) tx.ghi("contact", id, row);
      }, { before });
      return data;
    }, signal);
    // Other events can update hits while the HTTP request is in flight.
    cached = kho ? kho.docNhieu("contact", ids) : new Map(missing.map((id, index) => [id, loaded[index]]));
  }
  const profiles = [];
  for (const id of ids) {
    const profile = xuatProfile(id, cached.get(id));
    if (profile) profiles.push([id, profile]);
  }
  return Object.fromEntries(profiles);
});
