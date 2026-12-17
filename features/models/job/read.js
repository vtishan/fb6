const doiDongBo = new WeakMap();

function choJobDoc(promise, signal) {
  if (!signal) return promise;
  signal.throwIfAborted();
  let waiters = doiDongBo.get(promise);
  if (!waiters) {
    waiters = new Set();
    doiDongBo.set(promise, waiters);
    const finish = (failed, value) => {
      doiDongBo.delete(promise);
      for (const notify of waiters) notify(failed, value);
      waiters.clear();
    };
    Promise.resolve(promise).then((value) => finish(false, value), (error) => finish(true, error));
  }
  const { promise: result, resolve, reject } = Promise.withResolvers();
  const notify = (failed, value) => {
    signal.removeEventListener("abort", khiHuy);
    if (failed) reject(value);
    else resolve(value);
  };
  const khiHuy = () => {
    waiters.delete(notify);
    reject(signal.reason);
  };
  waiters.add(notify);
  signal.addEventListener("abort", khiHuy, { once: true });
  return result;
}

const dangTai = new WeakMap();

function moLuotTai(phien, byType, loai, pending, ids, tai, timeoutMs) {
  const controller = new AbortController();
  const owner = phien.signal;
  const signal = owner ? AbortSignal.any([owner, controller.signal]) : controller.signal;
  const waiters = new Set();
  const batch = { waiters, cancel: () => controller.abort() };
  for (const id of ids) pending.set(id, batch);
  const deadline = timeoutMs == null ? undefined :
    setTimeout(() => controller.abort(new DOMException("Hết thời gian tải Messenger.", "TimeoutError")), timeoutMs);
  deadline?.unref();
  let done = false;
  function finish(result, failed, error) {
    if (done) return;
    done = true;
    clearTimeout(deadline);
    signal.removeEventListener("abort", onAbort);
    for (const id of ids) if (pending.get(id) === batch) pending.delete(id);
    if (!pending.size) byType.delete(loai);
    for (const notify of waiters) notify(batch, result, failed, error);
    waiters.clear();
  }
  const onAbort = () => finish(undefined, true, signal.reason);
  signal.addEventListener("abort", onAbort, { once: true });
  Promise.resolve().then(() => {
    signal.throwIfAborted();
    return tai(ids, signal);
  }).then((result) => finish(result, false), (error) => finish(undefined, true, error));
  return batch;
}

function taiChung(phien, loai, ids, tai, signal, { timeoutMs = 30_000 } = {}) {
  signal?.throwIfAborted();
  if (!ids.length) return Promise.resolve([]);
  let byType = dangTai.get(phien);
  if (!byType) dangTai.set(phien, (byType = new Map()));
  let pending = byType.get(loai);
  if (!pending) byType.set(loai, (pending = new Map()));
  const batches = new Set(), moi = new Set();
  for (const id of ids) {
    const batch = pending.get(id);
    if (batch) batches.add(batch);
    else moi.add(id);
  }
  if (moi.size) batches.add(moLuotTai(phien, byType, loai, pending, [...moi], tai, timeoutMs));
  // Subscribe once per request, even when it supplies several of this caller's IDs.
  const sources = ids.map((id) => pending.get(id));
  const results = new Map();
  const { promise, resolve, reject } = Promise.withResolvers();
  function finish(failed, error) {
    signal?.removeEventListener("abort", onAbort);
    for (const batch of batches) {
      batch.waiters.delete(notify);
      if (!batch.waiters.size) batch.cancel();
    }
    batches.clear();
    if (failed) reject(error);
    else resolve(ids.map((id, index) => results.get(sources[index]).get(id)));
  }
  const onAbort = () => finish(true, signal.reason);
  function notify(batch, data, failed, error) {
    batches.delete(batch);
    if (failed) return finish(true, error);
    results.set(batch, data);
    if (!batches.size) finish(false);
  }
  for (const batch of batches) batch.waiters.add(notify);
  signal?.addEventListener("abort", onAbort, { once: true });
  return promise;
}

module.exports = { choJobDoc, taiChung };
