const { doiHoacHuy, maHoaSo } = require("../../../../shared/data");
const { guiForm } = require("../../../../shared/page");
const { chuanBiTep, luuJson } = require("../../signal/store/json-files");
const { khoaTep } = require("../../signal/store/sqlite");
const { taoThietBi, docThietBi, laSoHopLe } = require("./identity");

const urlDangKy = "https://reg-e2ee.facebook.com/v2/fb_register_v2";
const dangDangKy = new Map();
const daHuy = Symbol();

async function layThietBi(cauHinh, { storeDir, fetch = globalThis.fetch, signal } = {}) {
  signal?.throwIfAborted();
  const tep = await chuanBiTep(cauHinh.userId, storeDir);
  const thietBi = await docThietBi(tep, cauHinh.userId);
  signal?.throwIfAborted();
  if (thietBi?.wa_device_id != null) return thietBi;
  const daDangKy = dangDangKy.get(tep);
  if (daDangKy) {
    try {
      const ketQua = await (signal
        ? doiHoacHuy(daDangKy.promise, signal, daHuy)
        : daDangKy.promise);
      signal?.throwIfAborted();
      return ketQua;
    } catch (loi) {
      signal?.throwIfAborted();
      if (!daDangKy.signal?.aborted) throw loi;
      return layThietBi(cauHinh, { storeDir, fetch, signal });
    }
  }
  const promise = dangKyMay(tep, cauHinh, { fetch, signal }).finally(() =>
    dangDangKy.delete(tep),
  );
  dangDangKy.set(tep, { promise, signal });
  return promise;
}

const maSoBase64 = (so, co) => maHoaSo(so, co).toString("base64");

async function dangKyMay(tep, cauHinh, { fetch: tai, signal }) {
  if (cauHinh.catExpiresAt <= Date.now() / 1000) {
    throw new Error("CAT đã hết hạn trước khi đăng ký thiết bị E2EE.");
  }
  const moKhoa = await khoaTep(tep);
  try {
    // Another process may have finished before this process took the lock.
    let thietBi = await docThietBi(tep, cauHinh.userId);
    if (thietBi?.wa_device_id != null) return thietBi;
    signal?.throwIfAborted();
    if (!thietBi) {
      thietBi = taoThietBi(cauHinh.userId);
      await luuJson(tep, thietBi);
    }
    const { identityKey, signedPreKey } = thietBi;
    const phanHoi = await guiForm(
      tai,
      urlDangKy,
      {
        fbid: cauHinh.userId,
        fb_cat: cauHinh.cat,
        app_id: cauHinh.appId,
        device_id: thietBi.deviceUUID,
        e_regid: maSoBase64(thietBi.registrationId, 4),
        e_keytype: maSoBase64(5, 1),
        e_ident: identityKey.publicKey,
        e_skey_id: maSoBase64(signedPreKey.id, 3),
        e_skey_val: signedPreKey.publicKey,
        e_skey_sig: signedPreKey.signature,
        debug_info: `appVersion:302.0.${cauHinh.revision}`,
      },
      { signal },
    );
    if (!phanHoi.ok) throw new Error(`Đăng ký thiết bị E2EE trả HTTP ${phanHoi.status}.`);
    const duLieu = await phanHoi.json().catch(() => null);
    if (
      duLieu?.status !== 200 ||
      typeof duLieu.product !== "string" ||
      !laSoHopLe(duLieu.wa_device_id, 0xffffffff)
    ) {
      const status = Number.isInteger(duLieu?.status) ? ` (${duLieu.status})` : "";
      throw new Error(`Phản hồi đăng ký thiết bị E2EE không hợp lệ${status}.`);
    }
    thietBi.wa_device_id = duLieu.wa_device_id;
    await luuJson(tep, thietBi);
    return thietBi;
  } finally {
    await moKhoa();
  }
}

module.exports = { layThietBi };
