const { Root } = require("protobufjs/light");
const { kieuKetNoi } = require("./schema/connection");
const { kieuTinNhan } = require("./schema/messages");
const { kieuTepDinhKem } = require("./schema/media");
const { kieuTinCu } = require("./schema/legacy");

const wire = Root.fromJSON({
  nested: {
    ...kieuKetNoi,
    ...kieuTinNhan,
    ...kieuTepDinhKem,
    ...kieuTinCu,
  },
});

module.exports = { wire };
