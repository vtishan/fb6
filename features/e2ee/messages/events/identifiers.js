function docDiaChi(jid) {
  const isGroup = /^[1-9]\d*(?:-\d+)?@g\.us$/.test(jid ?? "");
  const userID = /^([1-9]\d*)(?:[.:]\d+)?@msgr$/.exec(jid ?? "")?.[1];
  return {
    isGroup,
    threadID: isGroup
      ? jid.slice(0, -5)
      : (userID ?? (/^[1-9]\d*$/.test(jid ?? "") ? jid : null)),
  };
}

module.exports = { docDiaChi };
