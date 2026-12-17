function laHostMedia(host) {
  return (
    typeof host === "string" &&
    /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:fbcdn\.net|fbsbx\.com|whatsapp\.net|facebook\.com)$/i.test(
      host,
    )
  );
}

function docUrlHttps(value) {
  const url = value && URL.parse(value);
  if (url?.protocol === "https:" && !url.username && !url.password) return url;
}

function urlTuRoute(file, route) {
  const path = file.directPath;
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    /[\\#\r\n]/.test(path)
  ) {
    throw new Error("Đường dẫn media E2EE không hợp lệ.");
  }
  const loai = file.mediaType === "audio" ? "ptt" : file.mediaType;
  const hash = file.fileEncSha256.toString("base64url");
  const viTriQuery = path.indexOf("?");
  const query = new URLSearchParams(path.slice(viTriQuery + 1));
  const hotAge = Date.now() / 1000 - Number(query.get("_nc_hot"));
  let bucket;
  if (hotAge >= 0 && hotAge < 86400) bucket = 1;
  else if (Number.isSafeInteger(route.maxBuckets) && route.maxBuckets > 0) {
    const duongDan = viTriQuery < 0 ? path : path.slice(0, viTriQuery);
    const id = duongDan.slice(duongDan.lastIndexOf("/") + 1).split("_")[1];
    if (/^\d{1,20}$/.test(id ?? ""))
      bucket = Number(BigInt(id) % BigInt(route.maxBuckets)) + 100;
  }
  let uuTien, macDinh, dauTien;
  for (const tuyen of route.hosts) {
    const { types, buckets } = tuyen;
    if (types && !types.includes(loai) && !types.includes(file.mediaType)) continue;
    if (bucket != null && buckets.includes(bucket)) {
      uuTien = tuyen;
      break;
    }
    if (buckets.includes(0)) macDinh ??= tuyen;
    dauTien ??= tuyen;
  }
  const host = uuTien ?? macDinh ?? dauTien;
  if (!host) throw new Error(`Messenger media_conn thiếu tuyến tải ${file.mediaType}.`);
  const cat = bucket == null ? "" : `&_nc_cat=${bucket}`;
  return `https://${host.name}${path}${viTriQuery < 0 ? "?" : "&"}hash=${hash}&mode=manual${cat}`;
}

module.exports = { laHostMedia, docUrlHttps, urlTuRoute };
