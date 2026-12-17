const { resolve } = require("node:path");
const { moKhoHopThu, thuMucMacDinh } = require("./store");
const { dauHopThu } = require("./pages");

const khoDangMo = new Map();

function giuKhoHopThu(taiKhoan, file = thuMucMacDinh) {
  const key = file === ":memory:" ? Symbol() : JSON.stringify([resolve(file), taiKhoan]);
  let owner = khoDangMo.get(key);
  if (!owner) {
    const lifetime = new AbortController();
    const kho = moKhoHopThu(taiKhoan, file);
    kho.signal = lifetime.signal;
    owner = { kho, lifetime, count: 0 };
    khoDangMo.set(key, owner);
  }
  owner.count++;
  let released = false;
  return { kho: owner.kho, release() {
    if (released) return;
    released = true;
    if (--owner.count > 0) return;
    khoDangMo.delete(key);
    owner.lifetime.abort();
    owner.kho.close();
  } };
}

module.exports = { moKhoHopThu, giuKhoHopThu, dauHopThu };
