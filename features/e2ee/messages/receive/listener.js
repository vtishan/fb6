const { taoKeepAlive } = require("../../../../shared/socket");
const {
  timNut,
  serverWap,
  taoMaIq,
  taoIq,
  loaiPhanHoiIq,
} = require("../../protocol/wap/stanza");
const { docTinCho } = require("../../signal/messages/outbox");
const { kiemTraDangNhap } = require("../../connection/session/login-status");
const { taoPhatTin } = require("../delivery/publisher");
const { taoKeoTin } = require("./offline-batches");
const { phatSuKienStanza } = require("./stanza-events");
const { taoXuLyTinMaHoa } = require("./encrypted-message");

async function nhanTin({ transport, gui, prekeys }, thietBi, kho, khoLink, khiCoTin, options) {
  const { signal, onError, keepAliveMs } = options;
  const taoMa = taoMaIq();
  let ping;
  const keoTin = taoKeoTin(gui);
  const keepAlive = taoKeepAlive(
    () => {
      gui(taoIq("get", (ping = taoMa()), "w:p"));
    },
    () => transport.close(new Error("Hết thời gian đợi pong E2EE.")),
    (loi) => transport.close(loi),
    keepAliveMs,
  );

  const donPong = transport.intercept((stanza) => {
    if (loaiPhanHoiIq(stanza, ping) !== "result") return false;
    ping = undefined;
    keepAlive.nhan();
    return true;
  });
  const { duaTin, duaSuKien, close } = taoPhatTin(transport, kho, khoLink, khiCoTin, options);
  const xuLyTinMaHoa = taoXuLyTinMaHoa({
    transport,
    gui,
    thietBi,
    kho,
    onError,
    duaTin,
    duaSuKien,
  });
  try {
    for (const [idTin, tin] of kho.lietKe("outbox")) {
      if (transport.signal.aborted) break;
      await duaTin(docTinCho(idTin, tin));
    }
    while (!signal.aborted) {
      const stanza = await transport.receive();
      const { tag, attrs } = stanza;
      kiemTraDangNhap(stanza);
      if (tag === "ib" && attrs.from === serverWap) {
        const edge = timNut(timNut(stanza, "edge_routing") ?? {}, "routing_info")?.content;
        if (Buffer.isBuffer(edge) && edge.length > 0 && edge.length <= 1024) {
          const maEdge = edge.toString("base64");
          if (kho.doc("meta", "edge") !== maEdge)
            await kho.capNhat(({ ghi }) => ghi("meta", "edge", maEdge));
        }
      }
      keoTin(stanza);
      if (
        tag === "iq" &&
        attrs.from === serverWap &&
        attrs.type === "get" &&
        attrs.xmlns === "urn:xmpp:ping"
      ) {
        if (attrs.id)
          gui({ tag: "iq", attrs: { id: attrs.id, type: "result", to: serverWap } });
        continue;
      }
      const prekeyDaXuLy = await prekeys.xuLy(stanza);
      if (prekeyDaXuLy && tag !== "notification") continue;
      if (tag === "notification" || tag === "chatstate" || tag === "receipt") {
        await phatSuKienStanza(stanza, thietBi.userId, prekeyDaXuLy, duaSuKien, gui);
        continue;
      }
      if (tag !== "message" && tag !== "appdata") continue;
      if (!(await xuLyTinMaHoa(stanza))) break;
    }
  } finally {
    donPong();
    keepAlive.close();
    transport.close();
    await close();
  }
}

module.exports = { nhanTin };
