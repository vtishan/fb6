const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { mkdtemp, readFile, rmdir, unlink } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { byteMediaToiDa } = require("../download/decrypt");
const { taoMayChuMedia } = require("./server");

const hostLink = "127.0.0.1";
const linkToiDa = 2048;

function taoKhoLink() {
  const cacTep = new Map();
  const cacBoHuy = new Set();
  const dangTao = new Set();
  let tongByte = 0;
  let diaChi;
  let thuMuc;
  let daDong;

  const server = taoMayChuMedia(cacTep);

  const xoaTep = (path) => unlink(path).catch(() => {});
  function kiemTraMo() {
    if (daDong) throw new Error("Kho link media đã đóng.");
  }

  async function taoLink(tao, mimeType, type) {
    kiemTraMo();
    if (!diaChi) {
      diaChi = once(server, "listening")
        .then(() => {
          server.unref();
          return `http://${hostLink}:${server.address().port}`;
        })
        .catch((loi) => {
          diaChi = undefined;
          throw loi;
        });
      server.listen(0, hostLink);
    }
    const origin = await diaChi;
    kiemTraMo();
    const dir = await (thuMuc ??= mkdtemp(join(tmpdir(), "messenger-media-")).catch((loi) => {
      thuMuc = undefined;
      throw loi;
    }));
    kiemTraMo();
    const id = randomUUID();
    const path = join(dir, id);
    const controller = new AbortController();
    cacBoHuy.add(controller);
    let size;
    try {
      size = await tao(path, controller.signal);
      controller.signal.throwIfAborted();
      if (!Number.isSafeInteger(size) || size < 0 || size > byteMediaToiDa) {
        throw new Error(type + " vượt quá dung lượng kho link.");
      }
    } catch (loi) {
      await xoaTep(path);
      throw loi;
    } finally {
      cacBoHuy.delete(controller);
    }
    const xoaCu = [];
    while (tongByte + size > byteMediaToiDa || cacTep.size >= linkToiDa) {
      const [duongCu, tepCu] = cacTep.entries().next().value;
      cacTep.delete(duongCu);
      tongByte -= tepCu.size;
      xoaCu.push(xoaTep(tepCu.path));
    }
    const duongDan = `/${type === "sticker" ? "sticker" : "media"}/${id}`;
    cacTep.set(duongDan, { path, size, mimeType });
    tongByte += size;
    if (xoaCu.length) await Promise.all(xoaCu);
    return {
      url: origin + duongDan,
      async doc({ signal, maxBytes = byteMediaToiDa } = {}) {
        if (!cacTep.has(duongDan)) return undefined;
        if (size > maxBytes) throw new Error("Media vượt quá giới hạn tải.");
        return readFile(path, { signal });
      },
    };
  }

  async function donDep() {
    for (const controller of cacBoHuy) controller.abort();
    await Promise.allSettled(dangTao);
    await diaChi?.catch(() => {});
    try {
      if (server.listening)
        await new Promise((resolve, reject) => {
          server.close((loi) => (loi ? reject(loi) : resolve()));
          server.closeAllConnections();
        });
    } finally {
      for (const { path } of cacTep.values()) await xoaTep(path);
      cacTep.clear();
      if (thuMuc) await rmdir(await thuMuc).catch(() => {});
    }
  }

  return {
    them(tao, mimeType, type = "media") {
      const task = taoLink(tao, mimeType, type);
      dangTao.add(task);
      return task.finally(() => dangTao.delete(task));
    },
    close: () => (daDong ??= Promise.resolve().then(donDep)),
  };
}

module.exports = { taoKhoLink };
