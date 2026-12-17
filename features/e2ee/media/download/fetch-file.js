const { createWriteStream } = require("node:fs");
const { pipeline } = require("node:stream/promises");
const { doiHoacHuy } = require("../../../../shared/data");
const { giaiMaMedia } = require("./decrypt");
const { laHostMedia, docUrlHttps, urlTuRoute } = require("../routing/url");

async function taiFile(file, limit, signal, tepLuu, fetch, layTuyenMedia) {
  signal.throwIfAborted();
  let url;
  if (file.directPath) {
    const route = await doiHoacHuy(layTuyenMedia(), signal);
    signal.throwIfAborted();
    url = urlTuRoute(file, route);
  } else {
    const parsed = docUrlHttps(file.url);
    if (!parsed || parsed.port || !laHostMedia(parsed.hostname)) {
      throw new Error("URL media E2EE không hợp lệ.");
    }
    url = parsed.href;
  }
  signal.throwIfAborted();
  const response = await fetch(url, { redirect: "error", signal });
  const luong = giaiMaMedia(response, file, limit, signal);
  if (tepLuu) {
    const dich = createWriteStream(tepLuu, { flags: "wx", mode: 0o600 });
    await pipeline(luong, dich, { signal });
    return dich.bytesWritten;
  }
  const khuc = [];
  for await (const bytes of luong) if (bytes.length) khuc.push(bytes);
  return khuc.length === 1 ? khuc[0] : Buffer.concat(khuc);
}

module.exports = { taiFile };
