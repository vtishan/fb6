const loaiNhom = new Set(["2", "3", "5", "8", "16", "26", "150", "151", "152", "153", "154", "155"]);
const loaiRieng = new Set(["1", "7", "10", "13", "15", "201", "207", "228"]);

function docLoai(value) {
  const kieu = String(value);
  if (loaiNhom.has(kieu)) return { isGroup: true, isE2EE: kieu === "16" };
  if (loaiRieng.has(kieu)) return { isGroup: false, isE2EE: kieu === "15" };
  return { isGroup: undefined, isE2EE: undefined };
}

module.exports = { docLoai };
