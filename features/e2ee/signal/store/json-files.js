const { randomUUID } = require("node:crypto");
const { mkdir, open, readFile, rename, unlink } = require("node:fs/promises");
const { join, resolve } = require("node:path");

const thuMucMacDinh = join("./data", "e2ee");

async function chuanBiTep(userId, storeDir = thuMucMacDinh, hauTo = "") {
  if (typeof userId !== "string" || !/^[1-9]\d*$/.test(userId)) {
    throw new Error("USER_ID E2EE không hợp lệ.");
  }
  const thuMuc = resolve(storeDir);
  await mkdir(thuMuc, { mode: 0o700, recursive: true });
  return join(thuMuc, `${userId}${hauTo}.json`);
}

async function docTepJson(tep) {
  let json;
  try {
    json = await readFile(tep, "utf8");
  } catch (loi) {
    if (loi.code === "ENOENT") return undefined;
    throw loi;
  }
  try {
    return JSON.parse(json);
  } catch {
    throw new Error("Tệp lưu trữ E2EE chứa JSON không hợp lệ.");
  }
}

async function luuJson(tep, duLieu) {
  const tepTam = `${tep}.${randomUUID()}.tmp`;
  const boGhi = await open(tepTam, "wx", 0o600);
  try {
    try {
      await boGhi.writeFile(JSON.stringify(duLieu));
      await boGhi.sync();
    } finally {
      await boGhi.close();
    }
    await rename(tepTam, tep);
  } finally {
    await unlink(tepTam).catch((loi) => {
      if (loi.code !== "ENOENT") throw loi;
    });
  }
}

module.exports = { chuanBiTep, docTepJson, luuJson };
