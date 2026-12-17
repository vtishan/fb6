function duLieuDaDoc(read, time) {
  return { read, time, readWatermarkTimestampMs: time };
}

function duLieuDaNhan(reader, time, watermark) {
  return { reader, time, readWatermarkTimestampMs: watermark };
}

module.exports = { duLieuDaDoc, duLieuDaNhan };
