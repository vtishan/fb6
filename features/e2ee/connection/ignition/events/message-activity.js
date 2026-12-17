const { docOTID } = require("../../../../../shared/ids");
const { docMaTinTheoOTID } = require("../../../../../shared/message-otid");
const { taoGhimTin } = require("../../../../../shared/events/pins");
const { duLieuDaDoc, duLieuDaNhan } = require("../../../../../shared/events/read");
const { idSo, maTin, mang } = require("./delta-fields");

const suKienHoatDong = {
  FBPinE2EEMessageMessagingPayload(
    delta,
    { thongTin, common, rawType, threadID, timestamp, kho },
  ) {
    const tao = (action, value, time) => {
      const otid = docOTID(value);
      if (!otid) return [];
      const created = idSo(time);
      return [
        {
          ...taoGhimTin({ ...thongTin, timestamp: timestamp ?? created }, rawType, action, {
            pinned_message_otid: otid,
            pinned_message_id: docMaTinTheoOTID(kho, threadID, otid),
            ...(created != null && { created_timestamp_ms: created }),
          }),
          ...common,
        },
      ];
    };
    return [
      ...mang(delta.pinned_messages_added).flatMap((row) =>
        tao("PINNED", row?.offline_threading_id, row?.created_timestamp_ms),
      ),
      ...mang(delta.pinned_messages_removed_otids).flatMap((otid) => tao("UNPINNED", otid)),
    ];
  },

  FBMarkReadMessagingPayload(delta, { event }) {
    const time = idSo(delta.read_timestamp_ms);
    return time === null
      ? []
      : event("mark_read", "mark_read", duLieuDaDoc(true, time));
  },

  FBMarkUnreadMessagingPayload(_delta, { event }) {
    return event("mark_unread", "mark_unread", { read: false });
  },

  FBReadReceiptMessagingPayload(delta, { event }) {
    const receipt = delta.read_receipt;
    const reader = docOTID(receipt?.participant_fbid);
    const watermark = idSo(receipt?.watermark_timestamp_ms);
    if (!reader || watermark === null) return [];
    const time = idSo(receipt.read_action_timestamp_ms) ?? watermark;
    return event(
      "read_receipt",
      "read_receipt",
      duLieuDaNhan(reader, time, watermark),
      { senderID: reader, timestamp: time },
    );
  },

  FBThreadFolderMessagingPayload(delta, { event }) {
    return typeof delta.system_folder_type === "string"
      ? event("thread_location_changed", "change_thread_folder", {
          folder: delta.system_folder_type,
        })
      : [];
  },

  FBDeleteThreadMessagingPayload(_delta, { event }) {
    return event("thread_deleted", "thread_delete", {});
  },

  FBRTCCallDataMessagingPayload(delta, { log, thongTin, senderID, timestamp }) {
    const rtc = delta.rtc_call_data;
    const state = rtc?.call_state_optional?.value;
    const time = idSo(rtc?.ongoing_call_timestamp_ms_optional?.value);
    const active = /^(AUDIO|VIDEO)_(GROUP|1TO1)_CALL$/.exec(state ?? "");
    if (!active && state !== "NO_ONGOING_CALL") return [];

    let callEvent = thongTin.isGroup ? "group_call_ended" : "call_ended";
    if (active) {
      callEvent = active[2] === "GROUP" ? "group_call_started" : "call_started";
    }
    return log(
      "messenger_call_log",
      {
        event: callEvent,
        video: active ? String(Number(active[1] === "VIDEO")) : null,
        caller_id: senderID,
        callState: state,
        ongoingCallTimestampMs: time,
        willExpandToNewThread: rtc?.will_expand_to_new_thread_optional?.value ?? null,
      },
      "log:thread-call",
      { timestamp: active ? (time ?? timestamp) : timestamp },
    );
  },

  FBUpdateE2EEPaymentsXMAMessagingPayload(delta, { log, senderID }) {
    const transactionID =
      maTin(delta.transaction_id) ??
      (typeof delta.transaction_id === "string" && delta.transaction_id
        ? delta.transaction_id
        : null);
    return transactionID
      ? log(
          "payment_updated",
          {
            transactionID,
            action: delta.action_type,
            status: delta.opg_status,
            transactionType: delta.transaction_type,
            amount: delta.amount,
            currency: delta.currency,
            participantID: docOTID(delta.target_user_fbid),
          },
          undefined,
          { senderID: docOTID(delta.initiating_user_fbid) },
        )
      : [];
  },
};

module.exports = { suKienHoatDong };
