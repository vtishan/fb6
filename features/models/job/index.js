const { taoJob, goiJobAdapter } = require("./run");
const { choJobDoc, taiChung } = require("./read");
const { docID, docTin, docIDSo, docKeyThread, docOTID, docThamSoTrang } = require("./arguments");
const { docDichE2EE, docTinE2EE } = require("./targets");
const { docSyncGroup, guiJobLightspeed } = require("./lightspeed");

module.exports = {
  taoJob, goiJobAdapter, choJobDoc, taiChung, docID, docTin, docIDSo, docKeyThread, docOTID, docSyncGroup, docThamSoTrang,
  docDichE2EE, docTinE2EE, guiJobLightspeed,
};
