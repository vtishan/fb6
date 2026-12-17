const { randomInt } = require("node:crypto");
const { thamSo } = require("../../protocol/payload");

function docMocTrang(batches) {
  let cursor;
  const phamVi = [];
  const mocHopThu = [];
  for (const { lenh, dau, complete } of batches) {
    if (complete === false) continue;
    if (dau?.group === "1" && typeof dau.cursor === "string" && dau.cursor) cursor = dau.cursor;
    for (const thuTuc of lenh) {
      if (thuTuc[1] === "threadsRangesQuery") {
        if (thamSo(thuTuc, 1) === true && thamSo(thuTuc, 2) === false) {
          phamVi.push([
            thamSo(thuTuc, 0), thamSo(thuTuc, 3), thamSo(thuTuc, 6), thamSo(thuTuc, 7),
          ]);
        }
      } else if (thuTuc[1] === "upsertInboxThreadsRange") {
        if (String(thamSo(thuTuc, 0)) === "1" && thamSo(thuTuc, 2) === true) {
          mocHopThu.push([0, thamSo(thuTuc, 4), thamSo(thuTuc, 1), 0]);
        }
      }
    }
  }
  return { cursor, cacMoc: phamVi.concat(mocHopThu) };
}

function docPhanTrang(batches) {
  const { cursor, cacMoc } = docMocTrang(batches);
  const tasks = [];
  if (!cursor || !cacMoc.length) return { cursor, tasks };
  const maDau = randomInt(1, 1 << 30);
  for (const moc of cacMoc) {
    const so = moc.map(String);
    if (!so.every((giaTri) => /^-?(?:0|[1-9]\d*)$/.test(giaTri))) continue;
    const [threadCha, threadMoc, thoiDiem, soTrang] = so.map(JSON.rawJSON);
    for (const syncGroup of [1, 95]) {
      tasks.push({
        failure_count: null,
        label: "145",
        queue_name: "trq",
        task_id: maDau + tasks.length,
        payload: JSON.stringify({
          is_after: 0,
          parent_thread_key: threadCha,
          reference_thread_key: threadMoc,
          reference_activity_timestamp: thoiDiem,
          additional_pages_to_fetch: soTrang,
          cursor: syncGroup === 1 ? cursor : null,
          messaging_tag: null,
          sync_group: syncGroup,
        }),
      });
    }
  }
  return { cursor, tasks };
}

module.exports = { docPhanTrang };
