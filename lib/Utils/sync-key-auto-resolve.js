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
var sync_key_auto_resolve_exports = {};
__export(sync_key_auto_resolve_exports, {
  makeSyncKeyAutoResolver: () => makeSyncKeyAutoResolver
});
module.exports = __toCommonJS(sync_key_auto_resolve_exports);
var import_logger = __toESM(require("./logger.js"), 0);
const makeSyncKeyAutoResolver = (deps) => {
  const { authState, requestKey } = deps;
  const log = deps.logger ?? import_logger.default;
  const asked = /* @__PURE__ */ new Set();
  return async () => {
    try {
      const keyId = authState.creds.myAppStateKeyId;
      if (!keyId) {
        return "no-id";
      }
      const stored = await authState.keys.get("app-state-sync-key", [keyId]);
      if (stored[keyId]) {
        return "present";
      }
      if (asked.has(keyId)) {
        return "already-asked";
      }
      await requestKey([keyId]);
      asked.add(keyId);
      return "requested";
    } catch (error) {
      log.warn({ error }, "failed to resolve the missing sync value");
      return "failed";
    }
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  makeSyncKeyAutoResolver
});
