var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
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
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var groupHistory_exports = {};
__export(groupHistory_exports, {
  sendGroupHistory: () => sendGroupHistory
});
module.exports = __toCommonJS(groupHistory_exports);
var import_fs = require("fs");
var import_WAProto = require("../../WAProto/index.js");
var import_Utils = require("../Utils/index.js");
var import_group_history = require("../Utils/group-history.js");
const sendGroupHistory = async (jid, receivers, messages, deps, options = {}) => {
  const { relayMessage, waUploadToServer, userJid, logger } = deps;
  if (!messages.length) {
    throw new Error("sendGroupHistory: no messages to share");
  }
  if (!receivers.length) {
    throw new Error("sendGroupHistory: no receivers");
  }
  const bundleBytes = (0, import_group_history.encodeGroupHistoryBundle)(messages);
  logger?.debug({ bytes: bundleBytes.length, count: messages.length }, "built group history bundle");
  const { mediaKey, encFilePath, fileEncSha256, fileSha256 } = await (0, import_Utils.encryptedStream)(bundleBytes, "group-history", {
    logger
  });
  const fileEncSha256B64 = fileEncSha256.toString("base64");
  let directPath;
  try {
    const uploaded = await waUploadToServer(encFilePath, {
      fileEncSha256B64,
      mediaType: "group-history",
      timeoutMs: options.mediaUploadTimeoutMs
    });
    directPath = uploaded.directPath;
  } finally {
    try {
      await import_fs.promises.unlink(encFilePath);
    } catch {
    }
  }
  const timestamps = messages.map((m) => typeof m.messageTimestamp === "number" ? m.messageTimestamp : Number(m.messageTimestamp || 0)).filter((t) => t > 0);
  const oldestMessageTimestamp = options.oldestMessageTimestamp ?? (timestamps.length ? Math.min(...timestamps) : (0, import_Utils.unixTimestampSeconds)());
  const metadata = {
    historyReceivers: receivers,
    oldestMessageTimestamp,
    messageCount: messages.length
  };
  const mediaKeyTimestamp = (0, import_Utils.unixTimestampSeconds)();
  const bundleMsg = (0, import_Utils.generateWAMessageFromContent)(jid, {
    messageHistoryBundle: {
      mimetype: import_group_history.GROUP_HISTORY_BUNDLE_MIMETYPE,
      fileSha256,
      mediaKey,
      fileEncSha256,
      directPath,
      mediaKeyTimestamp,
      messageHistoryMetadata: metadata
    }
  }, { userJid });
  await relayMessage(jid, bundleMsg.message, { messageId: bundleMsg.key.id });
  logger?.debug({ id: bundleMsg.key.id }, "sent group history bundle");
  const noticeMsg = (0, import_Utils.generateWAMessageFromContent)(jid, {
    messageHistoryNotice: {
      messageHistoryMetadata: metadata
    }
  }, { userJid });
  await relayMessage(jid, noticeMsg.message, { messageId: noticeMsg.key.id });
  logger?.debug({ id: noticeMsg.key.id }, "sent group history notice");
  return { bundle: bundleMsg, notice: noticeMsg, messageCount: messages.length };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  sendGroupHistory
});
