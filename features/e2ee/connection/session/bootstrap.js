function layCauHinh(trang, userIdCookie) {
  for (const ten of ["CurrentUserInitialData", "SiteData", "MessengerWebInitData"]) {
    if (trang.get(ten) === null) throw new Error(`HTML chứa cấu hình ${ten} không hợp lệ.`);
  }
  const { USER_ID: userId, APP_ID: maUngDung } = trang.get("CurrentUserInitialData") ?? {};
  const { client_revision: revision } = trang.get("SiteData") ?? {};
  const { cryptoAuthToken } = trang.get("MessengerWebInitData") ?? {};
  const { encrypted_serialized_cat: cat, expiration_time_in_seconds: catExpiresAt } =
    cryptoAuthToken ?? {};
  const appId = Number.isSafeInteger(maUngDung) ? String(maUngDung) : maUngDung;
  const truongThieu = [];
  if (typeof userId !== "string" || !/^[1-9]\d*$/.test(userId)) truongThieu.push("USER_ID");
  if (typeof appId !== "string" || !/^[1-9]\d*$/.test(appId)) truongThieu.push("APP_ID");
  if (!Number.isSafeInteger(revision) || revision < 1) truongThieu.push("client_revision");
  if (typeof cat !== "string" || !cat.trim()) truongThieu.push("encrypted_serialized_cat");
  if (!Number.isSafeInteger(catExpiresAt) || catExpiresAt < 1) {
    truongThieu.push("expiration_time_in_seconds");
  }
  if (truongThieu.length) {
    throw new Error(`HTML thiếu trường E2EE hợp lệ (${truongThieu.join(", ")}).`);
  }
  if (userId !== userIdCookie) {
    throw new Error(
      "CurrentUserInitialData.USER_ID trong HTML không khớp với c_user trong cookie.",
    );
  }
  return { userId, appId, revision, cat, catExpiresAt };
}

async function lamMoiCat(httpMessenger, cauHinh, signal) {
  const duLieu = await httpMessenger.graphql("MAWCatQuery", "29559957360285299", {}, signal);
  const { encrypted_serialized_cat: cat, expiration_time_in_seconds: catExpiresAt } =
    duLieu?.data?.secure_message_over_wa_cat_query ?? {};
  if (
    typeof cat !== "string" ||
    !cat.trim() ||
    !Number.isSafeInteger(catExpiresAt) ||
    catExpiresAt <= Date.now() / 1000
  ) {
    throw new Error("MAWCatQuery không trả CAT còn hạn.");
  }
  return { ...cauHinh, cat, catExpiresAt };
}

module.exports = { layCauHinh, lamMoiCat };
