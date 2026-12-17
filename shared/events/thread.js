function duLieuBietDanh(participantID, nickname) {
  return { participant_id: participantID, nickname };
}

function duLieuBieuTuong(emoji) {
  return { thread_icon: emoji, thread_quick_reaction_emoji: emoji };
}

function duLieuAnhNhom(url) {
  return { attachmentfbid: null, url };
}

function duLieuChuDe(label, color, id, name) {
  return {
    accessibility_label: label,
    theme_color: color,
    theme_id: id,
    theme_name_with_subtitle: name,
  };
}

function duLieuQuyenQuanTri(targetID, action, targetIDs) {
  return { TARGET_ID: targetID, ...(targetIDs !== undefined && { targetIDs }), ADMIN_EVENT: action };
}

module.exports = { duLieuBietDanh, duLieuBieuTuong, duLieuAnhNhom, duLieuChuDe, duLieuQuyenQuanTri };
