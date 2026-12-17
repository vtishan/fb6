const {
  timNut,
  serverWap,
  taoMaIq,
  taoIq,
  loaiPhanHoiIq,
} = require("../../protocol/wap/stanza");
const { themPrekey, suaPrekeys } = require("./records");
const { nut, nutKhoa, nutRegistration, nutIdentity } = require("./stanza");

function boTaoPrekey(
  thietBi,
  kho,
  gui,
  { prekeyCount = 30, prekeyTimeoutMs = 15_000, onUploadTimeout } = {},
) {
  if (!Number.isInteger(prekeyCount) || prekeyCount < 1 || prekeyCount > 200) {
    throw new RangeError("prekeyCount phải nằm trong khoảng 1–200.");
  }
  const taoMa = taoMaIq();
  let requestId;
  let timer;

  function close() {
    clearTimeout(timer);
    requestId = undefined;
  }

  async function taiLen(force = false) {
    const { uploaded, pending } = kho.doc("meta", "prekeys");
    if (requestId || (!force && uploaded && !pending.length)) return;
    const id = taoMa();
    requestId = id;
    try {
      if (!pending.length) {
        await suaPrekeys(kho, (prekeys, giaoDich) => {
          for (let i = 0; i < prekeyCount; i++) {
            prekeys.pending.push(themPrekey(prekeys, giaoDich).id);
          }
        });
      }
      const { pending: cacId } = kho.doc("meta", "prekeys");
      if (onUploadTimeout) {
        timer = setTimeout(() => {
          close();
          onUploadTimeout(new Error("Hết thời gian đợi IQ upload prekey."));
        }, prekeyTimeoutMs);
      }
      await gui(
        taoIq("set", id, "encrypt", [
          nutRegistration(thietBi),
          nutIdentity(thietBi),
          nut(
            "list",
            cacId.map((id) => nutKhoa("key", kho.doc("preKeys", id))),
          ),
          nutKhoa("skey", thietBi.signedPreKey),
          nut("type", Buffer.of(5)),
        ]),
      );
    } catch (loi) {
      close();
      throw loi;
    }
  }

  async function xuLy(stanza) {
    const { tag, attrs } = stanza;
    const type = loaiPhanHoiIq(stanza, requestId);
    if (type === "result") {
      clearTimeout(timer);
      await suaPrekeys(kho, (prekeys) => {
        prekeys.pending = [];
        prekeys.uploaded = true;
      });
      close();
      return true;
    }
    if (type === "error") {
      close();
      const code = timNut(stanza, "error")?.attrs.code;
      throw new Error(
        `IQ upload prekey bị từ chối${/^\d+$/.test(code ?? "") ? ` (${code})` : ""}.`,
      );
    }
    if (
      tag === "notification" &&
      attrs.id &&
      attrs.from === serverWap &&
      attrs.type === "encrypt" &&
      timNut(stanza, "count")
    ) {
      await gui({
        tag: "ack",
        attrs: { id: attrs.id, to: serverWap, class: "notification", type: "encrypt" },
      });
      await taiLen(true);
      return true;
    }
    return false;
  }

  return { taiLen, xuLy, close };
}

module.exports = { boTaoPrekey };
