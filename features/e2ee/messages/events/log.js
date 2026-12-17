const { taoLog } = require("../../../../shared/delta");

const thuocTinhLogE2EE = { isE2EE: true, encrypted: true, commandEligible: false };

function taoLogE2EE(thongTin, kind, rawType, data, loai, chiTiet) {
  return { ...taoLog(thongTin, kind, rawType, data, loai, chiTiet), ...thuocTinhLogE2EE };
}

module.exports = { taoLogE2EE, thuocTinhLogE2EE };
