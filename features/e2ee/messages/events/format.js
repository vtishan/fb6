const { docAdmin, chiTietAdmin } = require("./admin");
const { taoLogE2EE } = require("./log");
const { docHanhDong } = require("./metadata");

const loaiUngDung = {
  aiBotResponse: "ai_response",
  messageHistoryDocumentMessage: "message_history",
  homebaseSharingControl: "homebase_sharing_changed",
  signal: "signal",
  subProtocol: "unknown",
};

function docSuKienE2EE(thongTin, { admin, rawType, transport, data = {} }) {
  if (admin) return docAdmin(thongTin, admin, data);
  if (transport) {
    const placeholder = transport.placeholder;
    if (placeholder)
      return taoLogE2EE(
        thongTin,
        placeholder.type === "UNAVAILABLE_MESSAGE" ? "e2ee_unavailable" : "e2ee_ciphertext",
        "transport_event",
        { placeholderType: placeholder.type },
      );
    const device = transport.event?.deviceChange;
    if (device)
      return taoLogE2EE(thongTin, "device_changed", "transport_event", {
        ...device,
        action:
          { ADDED: "add", REMOVED: "remove", REPLACED: "replace" }[device.type] ?? "update",
      });
    if (transport.event?.icdcAlert)
      return taoLogE2EE(thongTin, "icdc_alert", "transport_event", {
        alertType: transport.event.icdcAlert.type,
      });
    return taoLogE2EE(thongTin, "transport_event", "transport_event", {});
  }
  const phat = (kind, loai, chiTiet) => taoLogE2EE(thongTin, kind, rawType, data, loai, chiTiet);
  switch (rawType) {
    case "chatEphemeralSetting":
      return phat(
        "disappearing_setting_changed",
        ...chiTietAdmin.disappearing_setting_changed(data),
      );
    case "metadataSync":
      return phat("metadata_sync", undefined, {
        actions: (data.actions ?? []).map(docHanhDong),
      });
    case "pollCreationMessage": {
      const id = thongTin.messageID;
      return phat("poll_created", "log:generic-admin-text", {
        message_type: "question_creation",
        question_id: id,
        question_json: JSON.stringify({ id, text: data.name, options: data.options }),
      });
    }
    case "pollUpdateMessage":
    case "locallyTransformedMessage": {
      const action = data.addOption ? "add_option" : data.vote ? "vote" : "update";
      return phat("poll_updated", "log:generic-admin-text", {
        message_type: action === "vote" ? "question_vote" : "question_update",
        question_id: data.pollCreationMessageKey?.id ?? data.pollCreationMessageId ?? null,
        action,
      });
    }
    case "screenshotAction":
      return phat(
        data.screenshotType === "SCREEN_RECORDING" ? "screen_recorded" : "screenshot_taken",
      );
    case "ravenActionNotifMessage": {
      const action = data.actionType ?? "PLAYED";
      return phat(
        action === "SCREENSHOT"
          ? "screenshot_taken"
          : action === "PLAYED"
            ? "view_once_opened"
            : "view_once_changed",
        undefined,
        { targetID: data.key?.id, action },
      );
    }
    case "paymentsTransactionMessage":
      return phat("payment_updated", undefined, { status: data.paymentStatus });
    case "extendedContentMessage": {
      const call = /^RTC_(MISSED_|ONGOING_)?(GROUP_)?(AUDIO|VIDEO)_CALL$/.exec(
        data.targetType ?? "",
      );
      if (!call) return phat("extended_content");
      const [, state, group, media] = call;
      const callType = group ? "group_call" : "call";
      const callState =
        state === "ONGOING_" ? "started" : state === "MISSED_" ? "missed" : "ended";
      return phat("messenger_call_log", "log:thread-call", {
        event: `${callType}_${callState}`,
        caller_id: thongTin.senderID,
        video: media === "VIDEO" ? "1" : "0",
      });
    }
    default:
      return phat(loaiUngDung[rawType] ?? rawType ?? "unknown");
  }
}

module.exports = { docSuKienE2EE };
