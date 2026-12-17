const { danhDauNhieuTin } = require("../../signal/messages/outbox");

const soTangDan = (a, b) => a - b;

function taoTinAlbum(theoChiMuc, soPhan) {
  const cacPhan = [...theoChiMuc.keys()].sort(soTangDan);
  const tinDau = theoChiMuc.get(cacPhan[0]);
  const tinGop = { ...tinDau, attachments: [] };
  if (tinDau.senderJID) Object.defineProperty(tinGop, "senderJID", { value: tinDau.senderJID });
  for (const index of cacPhan) {
    const tin = theoChiMuc.get(index);
    for (const tep of tin.attachments) tinGop.attachments.push(tep);
    if (!tinGop.body && tin.body) {
      const { body, args, mentions } = tin;
      Object.assign(tinGop, { body, args, mentions });
    }
    if (tinGop.type !== "message_reply" && tin.type === "message_reply") {
      const { type, replyToMessageId, messageReply } = tin;
      Object.assign(tinGop, { type, replyToMessageId, messageReply });
    }
  }
  if (soPhan > cacPhan.length) {
    Object.assign(tinGop, {
      albumIncomplete: true,
      albumExpected: soPhan,
      albumReceived: cacPhan.length,
    });
  }
  return tinGop;
}

function taoKhoAlbum(kho, phatTin, baoLoi, timeoutMs) {
  const cacNhom = new Map();

  function phat(nhom) {
    clearTimeout(nhom.timer);
    nhom.timer = undefined;
    const ids = new Set(nhom.ids);
    const tin = taoTinAlbum(nhom.theoChiMuc, nhom.expected);
    nhom.dangPhat = phatTin(ids, tin, nhom.key)
      .then(async (ok) => {
        if (ok) {
          cacNhom.delete(nhom.key);
          const denSau = [...nhom.ids].filter((id) => !ids.has(id));
          await danhDauNhieuTin(kho, denSau);
        } else {
          nhom.failed = true;
        }
      })
      .catch(baoLoi)
      .finally(() => {
        nhom.dangPhat = undefined;
      });
  }

  return {
    them(idTin, tin) {
      const album = tin?._album;
      if (!album || !tin.attachments.length) return false;
      const { id } = album;
      const index = Number(album.index),
        count = Number(album.count);
      if (
        typeof id !== "string" ||
        !id ||
        !Number.isSafeInteger(index) ||
        index < 0 ||
        !Number.isSafeInteger(count) ||
        count < 2 ||
        index >= count
      )
        return false;
      const key = JSON.stringify([
        "album",
        Boolean(tin.isGroup),
        String(tin.threadID),
        String(tin.senderID),
        id,
      ]);
      if (kho.daNhan(key)) return danhDauNhieuTin(kho, [idTin]);
      let nhom = cacNhom.get(key);
      if (!nhom) {
        nhom = { key, expected: count, ids: new Set(), theoChiMuc: new Map() };
        cacNhom.set(key, nhom);
      }
      if (nhom.ids.has(idTin) && !nhom.failed) return true;
      nhom.ids.add(idTin);
      if (!nhom.theoChiMuc.has(index)) nhom.theoChiMuc.set(index, tin);
      nhom.expected = Math.max(nhom.expected, count);
      if (!nhom.dangPhat) {
        if (nhom.failed || nhom.theoChiMuc.size >= nhom.expected) {
          nhom.failed = false;
          phat(nhom);
        } else nhom.timer ??= setTimeout(() => phat(nhom), Math.max(0, timeoutMs));
      }
      return true;
    },
    async close() {
      const tasks = [];
      for (const nhom of cacNhom.values()) {
        clearTimeout(nhom.timer);
        if (nhom.dangPhat) tasks.push(nhom.dangPhat);
      }
      cacNhom.clear();
      await Promise.all(tasks);
    },
  };
}

module.exports = { taoKhoAlbum };
