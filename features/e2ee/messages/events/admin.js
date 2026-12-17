const { taoGhimTin } = require("../../../../shared/events/pins");
const {
  duLieuBietDanh, duLieuBieuTuong, duLieuAnhNhom, duLieuChuDe, duLieuQuyenQuanTri,
} = require("../../../../shared/events/thread");
const { taoLogE2EE, thuocTinhLogE2EE } = require("./log");

const loaiTheoAdmin = {
  nicknameChanged: "nickname_changed",
  xmatThreadNickname: "nickname_changed",
  groupNameChanged: "thread_name_changed",
  xmatChangeThreadName: "thread_name_changed",
  quickReactionChanged: "quick_reaction_changed",
  xmatThreadQuickReaction: "quick_reaction_changed",
  chatThemeChanged: "theme_changed",
  xmatThemeColor: "theme_changed",
  disappearingSettingChanged: "disappearing_setting_changed",
  xmatDisappearingSetting: "disappearing_setting_changed",
  limitSharingChanged: "limit_sharing_changed",
  xmatMessagingLimitSharing: "limit_sharing_changed",
  groupImageChanged: "group_image_changed",
  iconChanged: "group_image_changed",
  xmatThreadIcon: "group_image_changed",
  groupMembershipAddModeChanged: "participant_update_mode_changed",
  xmatSetParticipantUpdateMode: "participant_update_mode_changed",
  xmatGroupThreadCreated: "group_created",
  linkCta: "link_cta",
  xmatLinkCta: "link_cta",
  xmatMagicWords: "magic_words_changed",
  xmatMessengerQrCodeScanned: "qr_code_scanned",
  xmatMessengerSharedAlbumAddition: "shared_album_added",
  xmatMessengerSharedAlbumContentRemoval: "shared_album_content_removed",
  xmatMessengerSharedAlbumDeletion: "shared_album_deleted",
  xmatMessengerSharedAlbumRename: "shared_album_renamed",
  xmatMessengerSharedAlbum: "shared_album",
  xmatUpdatePayments: "payment_updated",
  xmatMessengerMessageReminderSet: "message_reminder_set",
  xmatMessengerMessageReminderTriggered: "message_reminder_triggered",
  xmatFriendRequestConfirmedEncrypted: "friend_request_confirmed",
  xmatInstantGameEncryptedDynamicCustomUpdate: "instant_game_updated",
  xmatGenaiTaskAdd: "genai_task_added",
  xmatGenaiRateLimitUpsell: "genai_rate_limit",
  xmatPetInteraction: "pet_interaction",
  xmatMessengerChatFontChange: "chat_font_changed",
  xmatHomebaseStatusChanged: "homebase_status_changed",
  xmatHomebaseActionSummary: "homebase_action_summary",
};

const chiTietAdmin = {
  nickname_changed: (data) => [
    "log:user-nickname",
    duLieuBietDanh(data.targetUserId ?? data.participantId ?? null, data.nickname ?? ""),
  ],
  thread_name_changed: (data) => [
    "log:thread-name",
    { name: data.groupName ?? data.newThreadName ?? "" },
  ],
  theme_changed: (data) => [
    "log:thread-color",
    duLieuChuDe(
      data.accessibilityLabel ?? null,
      data.themeColor ?? null,
      data.themeId ?? null,
      data.themeNameWithSubtitle ?? data.themeName ?? null,
    ),
  ],
  group_image_changed: (data) => [
    "log:thread-image",
    duLieuAnhNhom(data.threadIcon ?? null),
  ],
  quick_reaction_changed: (data) => {
    const emoji = data.emojiName ?? data.threadQuickReactionEmoji ?? "";
    return ["log:thread-icon", duLieuBieuTuong(emoji)];
  },
  disappearing_setting_changed: (data) => [
    "log:generic-admin-text",
    {
      message_type: "change_ephemeral_mode",
      ephemeral_duration:
        data.disappearingSettingDurationSeconds ??
        data.disappearingSettingTime ??
        data.ephemeralExpiration ??
        (data.isEphemeralSettingReset ? 0 : null),
      old_ephemeral_duration:
        data.oldDisappearingSettingDurationSeconds ?? data.oldDisappearingSettingTime ?? null,
    },
  ],
  limit_sharing_changed: (data) => [
    "log:limit_sharing_changed",
    { sharingType: data.sharingType ?? data.limitSharingType },
  ],
  participant_update_mode_changed: (data) => [
    "log:participant_update_mode_changed",
    { mode: data.mode ?? data.participantUpdateMode },
  ],
  magic_words_changed: () => ["log:magic-words", {}],
};

function docAdmin(thongTin, rawType, data) {
  const phat = (kind, loai, chiTiet) => taoLogE2EE(thongTin, kind, rawType, data, loai, chiTiet);
  switch (rawType) {
    case "groupParticipantChanged":
    case "xmatAddParticipants":
    case "xmatRemoveParticipant": {
      const ids =
        data.targetUserId ??
        data.participantsAdded ??
        [data.removedParticipantFbid].filter(Boolean);
      if (data.action === "ADDED" || rawType === "xmatAddParticipants") {
        return phat("participant_added", "log:subscribe", {
          addedParticipants: ids.map((userFbId) => ({ userFbId, fullName: null })),
        });
      }
      if (data.action === "REMOVED" || rawType === "xmatRemoveParticipant") {
        return phat("participant_removed", "log:unsubscribe", {
          leftParticipantFbId: ids[0] ?? null,
          leftParticipantFbIds: ids,
        });
      }
      return phat("participant_changed");
    }
    case "groupAdminChanged":
    case "xmatChangeThreadAdmins": {
      const action =
        { ADDED: "add_admin", REMOVED: "remove_admin" }[data.action] ?? data.adminEvent;
      const kind =
        action === "add_admin"
          ? "admin_added"
          : action === "remove_admin"
            ? "admin_removed"
            : "admin_changed";
      const ids = data.targetUserId ?? [data.targetId].filter(Boolean);
      return phat(kind, "log:thread-admins", duLieuQuyenQuanTri(ids[0] ?? null, action ?? null, ids));
    }
    case "messagePinned":
    case "xmatPinMessageV2":
    case "xmatUnpinMessageV2": {
      const action = {
        messagePinned: data.action,
        xmatPinMessageV2: "PINNED",
        xmatUnpinMessageV2: "UNPINNED",
      }[rawType];
      return { ...taoGhimTin(thongTin, rawType, action, data), ...thuocTinhLogE2EE };
    }
    default: {
      const kind = loaiTheoAdmin[rawType] ?? "admin_changed";
      return phat(kind, ...(chiTietAdmin[kind]?.(data) ?? []));
    }
  }
}

module.exports = { docAdmin, chiTietAdmin };
