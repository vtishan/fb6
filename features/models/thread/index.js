const { docThongTinThread, docThreadGraph, taiTruongThread } = require("./graphql");
const { cotThreadInfo, ghiThreadGraph, docThreadKho, docThreadsKho } = require("./mailbox");
const { docTrangThoiGian } = require("./pagination");
const { docLinkMoi } = require("./invite");

module.exports = { docThongTinThread, docTrangThoiGian, docLinkMoi, cotThreadInfo, docThreadGraph, ghiThreadGraph, docThreadKho,
  docThreadsKho, taiTruongThread };
