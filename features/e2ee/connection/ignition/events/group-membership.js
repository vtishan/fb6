const { docOTID } = require("../../../../../shared/ids");
const { idSo, ids, mang, tuyChinh } = require("./delta-fields");

function docThayDoiDuyetThamGia(delta, { log, group, rawType }) {
  const value = tuyChinh(
    delta,
    rawType === "FBToggleThreadJoinApprovalMessagingPayload"
      ? "approval_mode_optional"
      : "join_request_approval_setting_optional",
  );
  return value == null
    ? []
    : log(
        "join_approval_setting_changed",
        {
          APPROVAL_MODE: typeof value === "boolean" ? String(Number(value)) : String(value),
        },
        "log:thread-approval-mode",
        group,
      );
}

const suKienThanhVien = {
  FBNewGroupThreadMessagingPayload(delta, { admin, group }) {
    return admin(
      "xmatGroupThreadCreated",
      {
        inviterID: docOTID(delta.inviter_id),
        participantIDs: ids(delta.thread?.participant_fbids),
      },
      group,
    );
  },

  FBAcceptGroupThreadMessagingPayload(delta, { log, group }) {
    const participantID = docOTID(delta.contact_id);
    return participantID
      ? log(
          "group_accepted",
          {
            participantID,
            subscribeSource: delta.subscribe_source,
            joinState: delta.group_participant_join_state,
          },
          undefined,
          group,
        )
      : [];
  },

  FBParticipantsAddedToGroupThreadMessagingPayload(delta, { admin, group }) {
    const rows = mang(delta.added_participants?.participant_list);
    const participants = ids(rows.map((row) => row?.contact_id));
    if (!participants.length) return [];
    const [tin] = admin(
      "groupParticipantChanged",
      { targetUserId: participants, action: "ADDED" },
      group,
    );
    tin.logMessageData.addedParticipants = participants.map((userFbId) => ({
      userFbId,
      fullName:
        rows.find((row) => docOTID(row?.contact_id) === userFbId)?.participant?.name ?? null,
    }));
    return [tin];
  },

  FBParticipantLeftGroupThreadMessagingPayload(delta, { admin, group }) {
    const target = docOTID(delta.left_participant_fbid);
    return target
      ? admin("groupParticipantChanged", { targetUserId: [target], action: "REMOVED" }, group)
      : [];
  },

  FBJoinGroupThreadGenericMapMutationMessagingPayload(delta, { log, group }) {
    const participants = ids([
      ...mang(delta.contact_ids),
      ...mang(delta.participant_subscribe_info).map((row) => row?.contact_id),
    ]);
    return participants.length
      ? log(
          "participant_joined",
          {
            participantIDs: participants,
            subscribeSource: mang(delta.participant_subscribe_info).map((row) => ({
              participantID: docOTID(row?.contact_id),
              source: row?.subscribe_source_text,
            })),
          },
          undefined,
          group,
        )
      : [];
  },

  FBPromoteGroupThreadAdminsMessagingPayload(delta, { admin, group }) {
    const targetUserId = ids(mang(delta.promoted_admins).map((row) => row?.admin_id));
    return targetUserId.length
      ? admin("groupAdminChanged", { targetUserId, action: "ADDED" }, group)
      : [];
  },

  FBDemoteGroupThreadAdminsMessagingPayload(delta, { admin, group }) {
    const targetUserId = ids(delta.demoted_admin_ids);
    return targetUserId.length
      ? admin("groupAdminChanged", { targetUserId, action: "REMOVED" }, group)
      : [];
  },

  FBSetParticipantUpdateModeMessagingPayload(delta, { admin, group, senderID }) {
    return delta.participant_update_mode != null
      ? admin(
          "xmatSetParticipantUpdateMode",
          {
            participantUpdateMode: delta.participant_update_mode,
            groupEvolutionVersion: idSo(delta.participant_update_mode_group_evolution_version),
          },
          {
            ...group,
            senderID: docOTID(delta.participant_update_mode_setter_id) ?? senderID,
          },
        )
      : [];
  },

  FBToggleThreadJoinApprovalMessagingPayload: docThayDoiDuyetThamGia,

  FBJoinRequestApprovalSettingMessagingPayload: docThayDoiDuyetThamGia,
};

module.exports = { suKienThanhVien };
