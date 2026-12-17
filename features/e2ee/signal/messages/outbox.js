const { docNoiDung } = require("./payload");

function tinDaLuu(kho, idTin, context) {
  if (kho.daNhan(idTin)) return { context, duplicate: true };
  const tinCho = kho.doc("outbox", idTin);
  if (tinCho) {
    const tinKhac = (tinCho.idKhac ?? []).flatMap((id) => {
      const tin = kho.doc("outbox", id);
      return tin ? [docTinCho(id, tin)] : [];
    });
    return { ...docTinCho(idTin, tinCho), tinKhac };
  }
}

function luuTinCho(giaoDich, idTin, context, cacTin) {
  const [tinDau, ...cacTinKhac] = cacTin.values();
  const idKhac = cacTinKhac.map((_, index) => JSON.stringify(["app", idTin, index]));
  giaoDich.ghi("outbox", idTin, {
    context,
    version: tinDau?.version,
    payload: tinDau?.payload,
    idKhac,
  });
  const tinKhac = cacTinKhac.map(({ version, payload, message }, index) => {
    const id = idKhac[index];
    giaoDich.ghi("outbox", id, { context, version, payload });
    return { idTin: id, context, version, message };
  });
  return { idTin, context, version: tinDau?.version, message: tinDau?.message, tinKhac };
}

function docTinCho(idTin, { context, version, payload, suKien }) {
  if (suKien) return { idTin, suKien };
  const message =
    payload && docNoiDung(Buffer.from(payload, "base64"), version, context.appdata).message;
  return { idTin, context, version, message };
}

async function danhDauNhieuTin(kho, ids, khoaAlbum) {
  if (!(ids.length ?? ids.size)) return;
  await kho.capNhat(({ ghi, danhDau }) => {
    for (const id of ids) {
      ghi("outbox", id, undefined);
      danhDau(id);
    }
    if (khoaAlbum) danhDau(khoaAlbum);
  });
}

module.exports = { tinDaLuu, luuTinCho, docTinCho, danhDauNhieuTin };
