var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var group_history_exports = {};
__export(group_history_exports, {
  GROUP_HISTORY_BUNDLE_MIMETYPE: () => GROUP_HISTORY_BUNDLE_MIMETYPE,
  encodeGroupHistoryBundle: () => encodeGroupHistoryBundle
});
module.exports = __toCommonJS(group_history_exports);
var import_minimal = __toESM(require("protobufjs/minimal.js"), 0);
var import_WAProto = require("../../WAProto/index.js");
const { Writer } = import_minimal.default;
const GROUP_HISTORY_BUNDLE_MIMETYPE = "application/octet-stream";
const encodeGroupHistoryBundle = (messages) => {
  const writer = Writer.create();
  for (const info of messages) {
    if (!info.key) {
      continue;
    }
    const keyBytes = import_WAProto.proto.MessageKey.encode(info.key).finish();
    const messageBytes = import_WAProto.proto.WebMessageInfo.encode(info).finish();
    const fsf = Writer.create();
    fsf.uint32(10).bytes(keyBytes);
    fsf.uint32(18).bytes(messageBytes);
    writer.uint32(10).bytes(fsf.finish());
  }
  return Buffer.from(writer.finish());
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  GROUP_HISTORY_BUNDLE_MIMETYPE,
  encodeGroupHistoryBundle
});
