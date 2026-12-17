function tachKhung(coDau, coKhung, xuLy) {
  let dem;
  let daNhan = 0;
  let coCan = 0;
  let choDau = false;

  return (bytes) => {
    for (let i = 0; i < bytes.length;) {
      if (!dem) {
        const dau = coDau(bytes[i]);
        if (!dau) return;
        const conLai = bytes.length - i;
        choDau = conLai < dau;
        coCan = choDau ? dau : coKhung(bytes, i, dau);
        if (conLai >= coCan) {
          if (xuLy(bytes, i, coCan) === false) return;
          i += coCan;
          continue;
        }
        dem = Buffer.allocUnsafe(choDau ? dau : conLai);
      }

      const nhan = Math.min(coCan - daNhan, bytes.length - i);
      const tong = daNhan + nhan;
      if (tong > dem.length) {
        const moi = Buffer.allocUnsafe(Math.min(coCan, Math.max(tong, dem.length * 2)));
        dem.copy(moi, 0, 0, daNhan);
        dem = moi;
      }
      bytes.copy(dem, daNhan, i, i + nhan);
      daNhan = tong;
      i += nhan;
      if (daNhan < coCan) return;
      if (choDau) {
        coCan = coKhung(dem, 0, coCan);
        choDau = false;
        if (daNhan < coCan) continue;
      }
      const khung = dem;
      dem = undefined;
      daNhan = 0;
      if (xuLy(khung, 0, coCan) === false) return;
    }
  };
}

module.exports = { tachKhung };
