function dongSocket(socket, ma = 1000) {
  if (socket.readyState < 2) socket.close(ma);
}

function taoKhoSocket(Socket, signal) {
  const cacSocket = new Map();

  function mo(url, headers) {
    signal.throwIfAborted();
    const socket = new Socket(url, { headers: { ...headers, Origin: "https://www.facebook.com" } });
    socket.binaryType = "arraybuffer";
    const dong = Promise.withResolvers();
    cacSocket.set(socket, dong.promise);
    socket.addEventListener("close", () => {
      cacSocket.delete(socket);
      dong.resolve();
    }, { once: true });
    return socket;
  }

  async function close() {
    for (const socket of cacSocket.keys()) {
      dongSocket(socket);
      if (socket.readyState === 3) cacSocket.delete(socket);
    }
    await Promise.all(cacSocket.values());
  }

  return { mo, close };
}

function ngheSocket(socket, signal, signalSocket, { mo, doc, dong, huy, loiSocket, loiXuLy, loiByte }) {
  const tuyChon = { signal: signalSocket };
  const motLan = { ...tuyChon, once: true };
  socket.addEventListener("open", () => {
    try {
      mo();
    } catch (loi) {
      loiXuLy(loi);
    }
  }, motLan);
  socket.addEventListener("message", ({ data }) => {
    if (signal?.aborted) return;
    try {
      if (data instanceof ArrayBuffer) doc(Buffer.from(data));
      else if (loiByte) throw new Error(loiByte);
    } catch (loi) {
      loiXuLy(loi);
    }
  }, tuyChon);
  socket.addEventListener("error", loiSocket, tuyChon);
  socket.addEventListener("close", ({ code }) => dong(code), motLan);
  signal?.addEventListener("abort", () => huy(), motLan);
  if (signal?.aborted) huy();
}

function taoPhienSocket(socket, signal, timeout, khiHetHan) {
  const boHuy = new AbortController();
  const { promise, resolve, reject } = Promise.withResolvers();
  const timer = setTimeout(khiHetHan, timeout);
  return {
    signal: boHuy.signal, promise, reject,
    gui: (bytes) => socket.send(bytes),
    close: (code) => dongSocket(socket, code),
    nghe: (handlers) => ngheSocket(socket, signal, boHuy.signal, handlers),
    sanSang() {
      clearTimeout(timer);
      resolve();
    },
    dung(loi) {
      clearTimeout(timer);
      boHuy.abort(loi);
      reject(loi);
    },
    giaHan: () => timer.refresh(),
  };
}

function taoKeepAlive(guiPing, khiHetHan, khiLoi, ms = 20_000) {
  let choPong = false;
  const timer = setTimeout(() => {
    if (choPong) return khiHetHan();
    try {
      choPong = true;
      if (guiPing() !== false) timer.refresh();
    } catch (loi) {
      khiLoi(loi);
    }
  }, ms);
  return {
    nhan() {
      choPong = false;
      timer.refresh();
    },
    close: () => clearTimeout(timer),
  };
}

module.exports = { taoKhoSocket, taoPhienSocket, taoKeepAlive };
