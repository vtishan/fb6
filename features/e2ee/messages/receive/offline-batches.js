const { timNut, serverWap } = require("../../protocol/wap/stanza");

function taoKeoTin(gui) {
  let soCho = 0;
  let soTon = Infinity;
  let daXong = false;
  function keo(offline = 0) {
    const count = Math.min(soTon - soCho, Math.max(2 ** (10 - offline), 10), 700);
    if (count <= 0) return;
    soCho += count;
    gui({ tag: "ib", content: [{ tag: "offline_batch", attrs: { count: String(count) } }] });
  }
  return (stanza) => {
    const { tag, attrs } = stanza;
    if (tag === "ib" && attrs.from === serverWap) {
      const preview = timNut(stanza, "offline_preview");
      if (
        preview &&
        /^\d+$/.test(preview.attrs.count) &&
        Number.isSafeInteger(Number(preview.attrs.count))
      ) {
        soCho = 0;
        soTon = Number(preview.attrs.count);
        daXong = soTon === 0;
        if (!daXong) keo();
      } else if (timNut(stanza, "offline")) {
        daXong = true;
      }
    } else if (!daXong && /^\d+$/.test(attrs.offline ?? "")) {
      soTon--;
      if (soCho > 0) soCho--;
      if (soCho <= 10) keo(Number(attrs.offline));
    }
  };
}

module.exports = { taoKeoTin };
