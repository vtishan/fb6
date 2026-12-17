const { docOTID } = require("../../../../../shared/ids");
const { idSo, mang, tuyChinh } = require("./delta-fields");

function docEmoji(delta) {
  return {
    threadQuickReactionEmoji: tuyChinh(delta, "custom_emoji_optional"),
    customEmojiImageUrl: delta.custom_emoji_image_url,
    avatarStickerInstructionKeyId: tuyChinh(
      delta,
      "avatar_sticker_instruction_key_id_optional",
    ),
    avatarStickerId:
      idSo(delta.avatar_sticker_id) ??
      (typeof delta.avatar_sticker_id === "string" ? delta.avatar_sticker_id : null),
    avatarStickerThumbnailImageUrl: delta.avatar_sticker_thumbnail_image_url,
    avatarStickerThumbnailImageMimeType: delta.avatar_sticker_thumbnail_image_mime_type,
    avatarStickerOriginalImageUrl: delta.avatar_sticker_original_image_url,
    avatarStickerOriginalImageMimeType: delta.avatar_sticker_original_image_mime_type,
  };
}

const suKienCaiDat = {
  FBSetParticipantNicknameMessagingPayload(delta, { admin }) {
    return mang(delta.participant_nicknames).flatMap((row) => {
      const participantId = docOTID(row?.participant_fbid);
      if (
        !participantId ||
        !Object.hasOwn(row, "nickname") ||
        (row.nickname != null && typeof row.nickname !== "string")
      ) {
        return [];
      }
      return admin("xmatThreadNickname", { participantId, nickname: row.nickname ?? "" });
    });
  },

  FBChangeThreadThemeMessagingPayload(delta, { admin, thread, kho }) {
    const themeId = docOTID(tuyChinh(delta, "theme_fbid_optional"));
    const variants = mang(delta.theme_variants);
    const variant =
      variants.find((row) => themeId && docOTID(row?.id) === themeId) ?? variants[0];
    const cached = themeId ? kho.doc("theme", themeId) : {};
    return admin("xmatThemeColor", {
      themeId,
      backgroundUrl: variant?.background_url ?? cached.backgroundUrl,
      accessibilityLabel: variant?.accessibility_label ?? cached.accessibilityLabel,
      themeColor:
        tuyChinh(delta, "outgoing_bubble_color_optional") ??
        (thread.themeID === themeId ? thread.color : undefined),
      themeNameWithSubtitle: variant?.name,
      backgroundGradientColors: variant?.background_gradient_colors,
      ...(delta.custom_emoji_optional != null && {
        customEmoji: tuyChinh(delta, "custom_emoji_optional"),
      }),
    });
  },

  FBChangeThreadNameMessagingPayload(delta, { admin, group }) {
    return typeof delta.thread_name === "string"
      ? admin("groupNameChanged", { groupName: delta.thread_name }, group)
      : [];
  },

  FBChangeThreadImageMessagingPayload(delta, { admin, group }) {
    if (
      !Object.hasOwn(delta, "thread_image_with_fallback") &&
      typeof delta.is_custom_thread_picture !== "boolean"
    ) {
      return [];
    }
    const image = delta.thread_image_with_fallback;
    return admin(
      "groupImageChanged",
      {
        threadIcon: image?.uri ?? image?.fallback_uri ?? null,
        isCustomThreadPicture: delta.is_custom_thread_picture,
      },
      group,
    );
  },

  FBChangeQuickReactionMessagingPayload(delta, { admin }) {
    return [
      "custom_emoji_optional",
      "custom_emoji_image_url",
      "avatar_sticker_id",
      "avatar_sticker_instruction_key_id_optional",
    ].some((field) => Object.hasOwn(delta, field))
      ? admin("xmatThreadQuickReaction", docEmoji(delta))
      : [];
  },

  FBDisappearingSettingMessagingPayload(delta, { admin, senderID, timestamp }) {
    return Object.hasOwn(delta, "disappearing_setting_ttl_optional")
      ? admin(
          "xmatDisappearingSetting",
          {
            disappearingSettingTime: tuyChinh(delta, "disappearing_setting_ttl_optional"),
            ephemeralityType: tuyChinh(
              delta,
              "disappearing_setting_ephemerality_type_optional",
            ),
          },
          {
            senderID:
              docOTID(tuyChinh(delta, "disappearing_setting_updated_by_optional")) ?? senderID,
            timestamp: idSo(delta.disappearing_setting_updated_ts) ?? timestamp,
          },
        )
      : [];
  },

  FBSetIsSharingLimitedMessagingPayload(delta, { admin }) {
    return typeof delta.is_sharing_limited === "boolean"
      ? admin("limitSharingChanged", {
          sharingType: delta.is_sharing_limited ? "ENABLED" : "DISABLED",
          isSharingLimited: delta.is_sharing_limited,
        })
      : [];
  },

  FBMessageSoundMessagingPayload(delta, { log }) {
    return Object.hasOwn(delta, "message_sound_optional")
      ? log("message_sound_changed", { sound: tuyChinh(delta, "message_sound_optional") })
      : [];
  },

  FBChangeMuteSettingsMessagingPayload(delta, { event }) {
    const muteUntil = String(delta.mute_until_time_ms ?? "");
    if (!/^-?\d{1,20}$/.test(muteUntil)) return [];
    return event("thread_mute_changed", "mute_thread", { muteUntil });
  },

  FBMuteCallsMessagingPayload(delta, { log }) {
    return idSo(delta.mute_calls_expire_time_ms) !== null ||
      String(delta.mute_calls_expire_time_ms) === "-1"
      ? log("thread_call_mute_changed", {
          muteUntil: String(delta.mute_calls_expire_time_ms),
        })
      : [];
  },

  FBGroupThreadNotifSettingsMessagingPayload(delta, { log, group }) {
    return Object.hasOwn(delta, "group_notification_settings_optional")
      ? log(
          "group_notification_settings_changed",
          {
            setting: tuyChinh(delta, "group_notification_settings_optional"),
          },
          undefined,
          group,
        )
      : [];
  },

  FBToggleReadReceiptsMessagingPayload(delta, { log }) {
    return Object.hasOwn(delta, "read_receipts_disabled") ||
      Object.hasOwn(delta, "read_receipt_setting_state")
      ? log("read_receipts_setting_changed", {
          readReceiptsDisabled: delta.read_receipts_disabled ?? null,
          setting: delta.read_receipt_setting_state ?? null,
        })
      : [];
  },

  FBToggleTypingIndicatorMessagingPayload(delta, { log }) {
    return Object.hasOwn(delta, "typing_indicator_setting_state_optional")
      ? log("typing_indicator_setting_changed", {
          setting: tuyChinh(delta, "typing_indicator_setting_state_optional"),
        })
      : [];
  },
};

module.exports = { suKienCaiDat };
