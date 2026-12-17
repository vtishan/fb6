const { randomInt } = require("node:crypto");

function taoOfflineID() {
  return ((BigInt(Date.now()) << 22n) | BigInt(randomInt(1 << 22))).toString();
}

function taoDotSync() {
  return JSON.rawJSON(taoOfflineID());
}

module.exports = { taoOfflineID, taoDotSync };
