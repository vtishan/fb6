const { Root } = require("protobufjs/light");
const { kieuUngDung } = require("./application");
const { kieuConsumer } = require("./consumer");
const { kieuArmadillo } = require("./armadillo");
const { kieuTransport } = require("./transport");
const { kieuQuanTri } = require("./admin");
const { kieuChung } = require("./common");

// Các trường sự kiện trích từ FaceBook.zip, theo FB-Messenger-E2EE tại commit
// 446b6af5d734a381dc0183af344a883c3ca7f896 (AGPL-3.0-or-later).
// https://github.com/HerokeyVN/FB-Messenger-E2EE
// Giấy phép đi kèm tại ../../../LICENSE.event-schema.

const schema = Root.fromJSON({
  nested: {
    ...kieuUngDung,
    ...kieuConsumer,
    ...kieuArmadillo,
    ...kieuTransport,
    ...kieuQuanTri,
    ...kieuChung,
  },
});

module.exports = { schema };
