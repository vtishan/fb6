const { docJson } = require("./data");

function chuanHoaCookie(cookie) {
  return (cookie ?? "").replace(/^\s*cookie\s*:\s*/i, "");
}

function docCookie(cookie, ten = "c_user") {
  return cookie.match(new RegExp(`(?:^|;)\\s*${ten}\\s*=\\s*([^;]*)`))?.[1].trim() || null;
}

function docTaiKhoan(cookie) {
  const userID = docCookie(cookie);
  if (!/^[1-9]\d*$/.test(userID ?? "")) throw new Error("Cookie thiếu c_user hợp lệ.");
  for (const [, ten, id] of cookie.matchAll(/(?:^|;)\s*(c_user|i_user)\s*=\s*([^;]*)/g)) {
    const value = id.trim();
    if (value !== userID && (ten === "c_user" || value)) throw new Error(`${ten} trong cookie khác tài khoản c_user.`);
  }
  return userID;
}

async function taiTrangMessenger(cookie, { fetch: tai = globalThis.fetch, signal } = {}) {
  docTaiKhoan(cookie);
  let url = "https://www.facebook.com/messages/";
  let phanHoi;
  for (let i = 0; i < 4; i++) {
    phanHoi = await tai(url, {
      headers: { Cookie: cookie },
      redirect: "manual",
      signal,
    });
    if (phanHoi.status >= 300 && phanHoi.status < 400) {
      const next = phanHoi.headers.get("location");
      if (next) {
        const resolved = new URL(next, url);
        const allowedOrigin = resolved.origin === "https://www.facebook.com" || resolved.origin === "https://web.facebook.com";
        if (allowedOrigin && resolved.pathname.startsWith("/messages/")) {
          url = resolved.toString();
          continue;
        }
      }
    }
    break;
  }
  if (!phanHoi.ok) throw new Error(`Facebook trả HTTP ${phanHoi.status} khi tải Messenger.`);
  return docCauHinh(await phanHoi.text());
}

function docCauHinh(html) {
  const mau = /\["(DGWWebConfig|MqttWebDeviceID|WmiMessagingRegion|CurrentUserInitialData|SiteData|MessengerWebInitData|DTSGInitialData|DTSGInitData|LSD|ServerAppID|LSPlatformMessengerSyncParams|IntlCurrentLocale)",\s*\[\],\s*\{/g;
  const cauHinh = new Map();
  for (const khop of html.matchAll(mau)) {
    const [vanBan, ten] = khop;
    if (cauHinh.has(ten)) continue;
    const dau = khop.index + vanBan.length - 1;
    let doSau = 1;
    let trongChuoi = false;
    let cuoi = dau + 1;
    for (; cuoi < html.length && doSau > 0; cuoi++) {
      const kyTu = html[cuoi];
      if (trongChuoi) {
        if (kyTu === "\\") cuoi++;
        else if (kyTu === '"') trongChuoi = false;
      } else if (kyTu === '"') trongChuoi = true;
      else if (kyTu === "{") doSau++;
      else if (kyTu === "}") doSau--;
    }
    cauHinh.set(ten, docJson(html.slice(dau, cuoi)));
    if (cauHinh.size === 12) break;
  }
  return cauHinh;
}

function guiForm(tai, url, data, { signal, cookie, lsd } = {}) {
  const multipart = data instanceof FormData;
  return tai(url, {
    method: "POST", redirect: "error", signal, body: multipart ? data : new URLSearchParams(data),
    headers: {
      Origin: "https://www.facebook.com",
      ...(!multipart && { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" }),
      ...(cookie && { Cookie: cookie }), ...(lsd && { "x-fb-lsd": lsd }),
    },
  });
}

function taoHttpMessenger(cookie, trang, { fetch: tai = globalThis.fetch } = {}) {
  const userID = docTaiKhoan(cookie);
  const bootstrapID = trang.get("CurrentUserInitialData")?.USER_ID;
  if (bootstrapID != null && String(bootstrapID) !== userID) throw new Error("Bootstrap HTTP không khớp tài khoản Messenger.");
  async function post(url, data, signal, ten, docPhanHoi = docJson) {
    if (URL.parse(url)?.origin !== "https://www.facebook.com") throw new Error("URL ngoài phiên HTTP Messenger.");
    const dtsg = trang.get("DTSGInitialData")?.token || trang.get("DTSGInitData")?.token;
    const lsd = trang.get("LSD")?.token;
    if (typeof dtsg !== "string" || !dtsg) throw new Error(`HTML thiếu fb_dtsg để chạy ${ten}.`);
    let tong = 0;
    for (let i = 0; i < dtsg.length; i++) tong += dtsg.charCodeAt(i);
    const coLsd = typeof lsd === "string" && lsd;
    const revision = trang.get("SiteData")?.client_revision;
    const auth = {
      av: userID, __user: userID, __a: "1", ...(revision != null && { __rev: String(revision) }),
      fb_dtsg: dtsg, jazoest: "2" + tong, ...(coLsd && { lsd }),
    };
    let form = { ...data, ...auth };
    if (data instanceof FormData) {
      form = new FormData();
      for (const [khoa, giaTri] of Object.entries(auth)) form.set(khoa, giaTri);
      for (const [khoa, giaTri] of data) if (!Object.hasOwn(auth, khoa)) form.append(khoa, giaTri);
    }
    const phanHoi = await guiForm(tai, url, form, { cookie, signal, lsd: coLsd });
    if (!phanHoi.ok) throw new Error(`${ten} trả HTTP ${phanHoi.status}.`);
    const ketQua = docPhanHoi((await phanHoi.text()).replace(/^\s*for\s*\(;;\);/, ""));
    if (!ketQua || typeof ketQua !== "object") throw new Error(`${ten} trả phản hồi Messenger không hợp lệ.`);
    const loiGraphQL = ketQua.errors?.[0];
    if (loiGraphQL || ketQua.error || ketQua.success === false) {
      throw new Error(loiGraphQL?.message || ketQua.errorDescription || ketQua.errorSummary ||
        ketQua.error?.message || `Messenger từ chối ${ten}.`);
    }
    return ketQua;
  }

  function graphql(ten, docID, bien, signal) {
    return post("https://www.facebook.com/api/graphql/", {
      fb_api_caller_class: "RelayModern", fb_api_req_friendly_name: ten,
      doc_id: docID, variables: JSON.stringify(bien), server_timestamps: "true",
    }, signal, ten);
  }

  async function graphqlBatch(ten, docID, bien, signal) {
    const phanHoi = await post("https://www.facebook.com/api/graphqlbatch/", {
      batch_name: ten, queries: JSON.stringify({ o0: { doc_id: docID, query_params: bien } }),
    }, signal, ten, (raw) => docJson(raw) ?? raw.trim().split(/\r?\n/).filter((dong) => dong.trim()).map(docJson));
    const cacGoi = Array.isArray(phanHoi) ? phanHoi : [phanHoi];
    const goi = cacGoi.find((dong) => dong && Object.hasOwn(dong, "o0"))?.o0 ?? cacGoi.find((dong) => dong?.data);
    const loi = goi?.errors?.[0];
    if (loi || goi?.error || cacGoi.some((dong) => dong == null || Number(dong.error_results) > 0) || !goi?.data) {
      throw new Error(loi?.message || goi?.error?.message || `${ten} không trả dữ liệu Messenger hợp lệ.`);
    }
    return goi.data;
  }
  return { post, graphql, graphqlBatch };
}

module.exports = { chuanHoaCookie, docCookie, taiTrangMessenger, guiForm, taoHttpMessenger };
