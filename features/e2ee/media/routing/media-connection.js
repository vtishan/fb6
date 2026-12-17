const { timNut, taoMaIq, taoIq, loaiPhanHoiIq } = require("../../protocol/wap/stanza");
const { laHostMedia } = require("./url");

function docMediaConn(stanza) {
  const node = timNut(stanza, "media_conn");
  const hosts = [];
  for (const host of Array.isArray(node?.content) ? node.content : []) {
    if (host.tag !== "host" || !laHostMedia(host.attrs.hostname)) continue;
    const download = timNut(host, "download");
    const buckets = timNut(host, "download_buckets")?.content;
    hosts.push({
      name: host.attrs.hostname,
      types:
        download &&
        (Array.isArray(download.content) ? download.content.map(({ tag }) => tag) : []),
      buckets: Array.isArray(buckets) ? buckets.map(({ tag }) => Number(tag)) : [],
    });
  }
  if (!hosts.length) throw new Error("Messenger media_conn thiếu máy chủ tải media.");
  const ttl = Number(node.attrs.ttl);
  return {
    hosts,
    maxBuckets: Number(node.attrs.max_buckets),
    expires: Date.now() + (ttl > 0 ? ttl : 0) * 1000,
  };
}

function taoTuyenMedia(transport, gui) {
  const taoMa = taoMaIq();
  let pending;
  let route;

  function xongYeuCau(loi, stanza) {
    const { resolve, reject, timer } = pending;
    pending = undefined;
    clearTimeout(timer);
    if (loi) return reject(loi);
    try {
      route = docMediaConn(stanza);
      resolve(route);
    } catch (loi) {
      reject(loi);
    }
  }

  transport.intercept((stanza) => {
    const type = loaiPhanHoiIq(stanza, pending?.id);
    if (type === "result") xongYeuCau(null, stanza);
    else if (type === "error") xongYeuCau(new Error("Messenger từ chối IQ media_conn."));
    else return false;
    return true;
  });
  transport.signal.addEventListener(
    "abort",
    () => {
      if (pending) xongYeuCau(transport.signal.reason);
    },
    { once: true },
  );

  async function layTuyenMedia() {
    if (route?.expires > Date.now()) return route;
    if (pending) return pending.promise;
    transport.signal.throwIfAborted();
    const id = taoMa();
    const timeout = () => xongYeuCau(new Error("Hết thời gian đợi IQ media_conn."));
    const request = { ...Promise.withResolvers(), id, timer: setTimeout(timeout, 15_000) };
    pending = request;
    try {
      gui(taoIq("set", id, "w:m", [{ tag: "media_conn" }]));
    } catch (loi) {
      if (pending === request) xongYeuCau(loi);
    }
    return request.promise;
  }

  return layTuyenMedia;
}

module.exports = { taoTuyenMedia };
