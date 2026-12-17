const { docMa, thamSo } = require("../../protocol/payload");
const { laChuoi, soHoacNull } = require("./fields");

function ghiContact(tx, lenh, dayDu) {
  const id = docMa(lenh, 0);
  if (!id) return;
  const old = tx.doc("contact", id);
  const authority = soHoacNull(thamSo(lenh, dayDu ? 21 : 14));
  if (dayDu && authority != null && old.authority > authority) return;

  const gender = soHoacNull(thamSo(lenh, dayDu ? 40 : 18));
  const friendshipStatus = dayDu ? soHoacNull(thamSo(lenh, 45)) : undefined;
  const photo = laChuoi(thamSo(lenh, 2));
  const photoLarge = dayDu ? laChuoi(thamSo(lenh, 5)) : undefined;
  const coTrangThaiBanBe = friendshipStatus != null && friendshipStatus >= 0 && friendshipStatus <= 4;
  const patch = {
    name: laChuoi(thamSo(lenh, dayDu ? 9 : 3)),
    photoUrl: photoLarge || (photo === undefined ? photoLarge : photo),
    firstName: laChuoi(thamSo(lenh, dayDu ? 18 : 21)),
    username: dayDu ? laChuoi(thamSo(lenh, 43)) : undefined,
    gender: gender === null ? null : [0, 1, 2, 6][gender],
    isFriend: coTrangThaiBanBe ? friendshipStatus === 1 : undefined,
    authority,
  };
  if (!dayDu) {
    for (const key of Object.keys(patch)) {
      if (Object.hasOwn(old, key)) delete patch[key];
    }
  }
  tx.ghi("contact", id, patch);
}

module.exports = { ghiContact };
