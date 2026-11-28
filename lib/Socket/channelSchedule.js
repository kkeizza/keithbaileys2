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
var channelSchedule_exports = {};
__export(channelSchedule_exports, {
  CHANNEL_SCHEDULE_FETCH_MAX_COUNT: () => CHANNEL_SCHEDULE_FETCH_MAX_COUNT,
  NEWSLETTER_SCHEDULED_MESSAGE_FIELD_NUMBER: () => NEWSLETTER_SCHEDULED_MESSAGE_FIELD_NUMBER,
  SCHEDULED_MESSAGE_INNER_FIELD_NUMBER: () => SCHEDULED_MESSAGE_INNER_FIELD_NUMBER,
  cancelChannelPost: () => cancelChannelPost,
  decodeChannelScheduledPost: () => decodeChannelScheduledPost,
  fetchChannelScheduledPosts: () => fetchChannelScheduledPosts,
  rescheduleChannelPost: () => rescheduleChannelPost,
  scheduleChannelPost: () => scheduleChannelPost,
  sendChannelPostNow: () => sendChannelPostNow,
  unwrapNewsletterScheduledMessage: () => unwrapNewsletterScheduledMessage,
  wrapNewsletterScheduledMessage: () => wrapNewsletterScheduledMessage
});
module.exports = __toCommonJS(channelSchedule_exports);
var import_boom = require("@hapi/boom");
var import_minimal = __toESM(require("protobufjs/minimal.js"), 0);
var import_WAProto = require("../../WAProto/index.js");
var import_generics = require("../Utils/generics.js");
var import_Utils = require("../Utils/index.js");
var import_WABinary = require("../WABinary/index.js");
const NEWSLETTER_SCHEDULED_MESSAGE_FIELD_NUMBER = 132;
const SCHEDULED_MESSAGE_INNER_FIELD_NUMBER = 1;
const CHANNEL_SCHEDULE_FETCH_MAX_COUNT = 100;
const wrapNewsletterScheduledMessage = (innerMessageBytes) => {
  const wrapped = import_minimal.default.Writer.create().uint32(SCHEDULED_MESSAGE_INNER_FIELD_NUMBER << 3 | 2).bytes(innerMessageBytes).finish();
  return import_minimal.default.Writer.create().uint32(NEWSLETTER_SCHEDULED_MESSAGE_FIELD_NUMBER << 3 | 2).bytes(wrapped).finish();
};
const unwrapNewsletterScheduledMessage = (bytes) => {
  const reader = import_minimal.default.Reader.create(bytes);
  while (reader.pos < reader.len) {
    const tag = reader.uint32();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === NEWSLETTER_SCHEDULED_MESSAGE_FIELD_NUMBER && wire === 2) {
      const wrapped = reader.bytes();
      const inner = import_minimal.default.Reader.create(wrapped);
      while (inner.pos < inner.len) {
        const innerTag = inner.uint32();
        if (innerTag >>> 3 === SCHEDULED_MESSAGE_INNER_FIELD_NUMBER && (innerTag & 7) === 2) {
          return inner.bytes();
        }
        inner.skipType(innerTag & 7);
      }
      return void 0;
    }
    reader.skipType(wire);
  }
  return void 0;
};
const toPublishSeconds = (publishAtMs) => Math.floor(publishAtMs / 1e3);
const textOf = (message) => message.extendedTextMessage?.text || message.conversation || void 0;
const getScheduledMediaType = (message) => {
  if (message.imageMessage) {
    return "image";
  } else if (message.videoMessage) {
    return message.videoMessage.gifPlayback ? "gif" : "video";
  } else if (message.audioMessage) {
    return message.audioMessage.ptt ? "ptt" : "audio";
  } else if (message.contactMessage) {
    return "vcard";
  } else if (message.documentMessage) {
    return "document";
  } else if (message.contactsArrayMessage) {
    return "contact_array";
  } else if (message.liveLocationMessage) {
    return "livelocation";
  } else if (message.stickerMessage) {
    return "sticker";
  } else if (message.listMessage) {
    return "list";
  } else if (message.listResponseMessage) {
    return "list_response";
  } else if (message.buttonsResponseMessage) {
    return "buttons_response";
  } else if (message.orderMessage) {
    return "order";
  } else if (message.productMessage) {
    return "product";
  } else if (message.interactiveResponseMessage) {
    return "native_flow_response";
  } else if (message.groupInviteMessage) {
    return "url";
  }
  return "";
};
const getScheduledMessageType = (message) => {
  const normalized = (0, import_Utils.normalizeMessageContent)(message);
  if (!normalized) {
    return "text";
  }
  if (normalized.pollCreationMessage || normalized.pollCreationMessageV2 || normalized.pollCreationMessageV3 || normalized.pollUpdateMessage || normalized.pollAddOptionMessage) {
    return "poll";
  }
  if (getScheduledMediaType(normalized) !== "") {
    return "media";
  }
  return "text";
};
const buildScheduledContent = async (content, deps, options) => {
  const inner = await (0, import_Utils.generateWAMessageContent)(content, { ...options, upload: deps.waUploadToServer });
  if (options.aiContent) {
    if (inner.imageMessage) {
      inner.imageMessage.imageSourceType = import_WAProto.proto.Message.ImageMessage.ImageSourceType.AI_GENERATED;
    } else if (inner.videoMessage) {
      inner.videoMessage.videoSourceType = import_WAProto.proto.Message.VideoMessage.VideoSourceType.AI_GENERATED;
    }
  }
  return inner;
};
const buildScheduledEnvelope = (inner) => {
  const bytes = wrapNewsletterScheduledMessage((0, import_generics.encodeNewsletterMessage)(inner));
  const mediaType = getScheduledMediaType((0, import_Utils.normalizeMessageContent)(inner) || inner);
  return {
    type: getScheduledMessageType(inner),
    plaintextAttrs: mediaType ? { mediatype: mediaType } : {},
    bytes
  };
};
const scheduledMeta = (extra = {}) => ({
  tag: "meta",
  attrs: { type: "scheduled_message", ...extra }
});
const checkPublishAt = (publishAtMs) => {
  if (!Number.isFinite(publishAtMs)) {
    throw new import_boom.Boom("publishAtMs must be a finite ms-epoch timestamp", { statusCode: 400 });
  }
  const publishAtSeconds = toPublishSeconds(publishAtMs);
  if (publishAtSeconds * 1e3 <= Date.now()) {
    throw new import_boom.Boom("publishAtMs must be in the future", { statusCode: 400 });
  }
  return publishAtSeconds;
};
const checkClientId = (clientId, action) => {
  if (!clientId) {
    throw new import_boom.Boom(`clientId is required to ${action} a scheduled channel post`, { statusCode: 400 });
  }
};
const scheduleChannelPost = async (jid, content, publishAtMs, deps, options = {}) => {
  const publishAtSeconds = checkPublishAt(publishAtMs);
  const inner = await buildScheduledContent(content, deps, options);
  const id = (0, import_generics.generateMessageIDV2)(deps.userJid);
  const envelope = buildScheduledEnvelope(inner);
  await deps.sendNode({
    tag: "message",
    attrs: {
      to: jid,
      id,
      type: envelope.type
    },
    content: [
      scheduledMeta({ st: publishAtSeconds.toString() }),
      { tag: "plaintext", attrs: envelope.plaintextAttrs, content: envelope.bytes }
    ]
  });
  return { id, channelJid: jid, message: inner, publishAtMs, publishAtSeconds, text: textOf(inner) };
};
const rescheduleChannelPost = async (jid, clientId, content, publishAtMs, deps, options = {}) => {
  checkClientId(clientId, "reschedule");
  const publishAtSeconds = checkPublishAt(publishAtMs);
  const inner = await buildScheduledContent(content, deps, options);
  const envelope = buildScheduledEnvelope(inner);
  const raw = await deps.query({
    tag: "message",
    attrs: {
      to: jid,
      type: envelope.type,
      id: clientId,
      edit: "3"
    },
    content: [
      scheduledMeta({ st: publishAtSeconds.toString() }),
      { tag: "plaintext", attrs: envelope.plaintextAttrs, content: envelope.bytes }
    ]
  });
  return { id: clientId, channelJid: jid, message: inner, publishAtMs, publishAtSeconds, text: textOf(inner), raw };
};
const sendChannelPostNow = async (jid, clientId, content, deps, options = {}) => {
  checkClientId(clientId, "send now");
  const inner = await buildScheduledContent(content, deps, options);
  const envelope = buildScheduledEnvelope(inner);
  const raw = await deps.query({
    tag: "message",
    attrs: {
      to: jid,
      type: envelope.type,
      id: clientId,
      edit: "3"
    },
    content: [
      scheduledMeta({ send_now: "true" }),
      { tag: "plaintext", attrs: envelope.plaintextAttrs, content: envelope.bytes }
    ]
  });
  return { id: clientId, channelJid: jid, message: inner, text: textOf(inner), raw };
};
const cancelChannelPost = async (jid, clientId, deps) => {
  checkClientId(clientId, "cancel");
  return deps.query({
    tag: "message",
    attrs: {
      to: jid,
      type: "text",
      id: clientId,
      edit: "8"
    },
    content: [
      scheduledMeta(),
      { tag: "plaintext", attrs: {} }
    ]
  });
};
const decodeChannelScheduledPost = (node, channelJid) => {
  const id = node.attrs.id;
  if (!id) {
    return void 0;
  }
  const plaintextNode = (0, import_WABinary.getBinaryNodeChild)(node, "plaintext");
  if (!plaintextNode?.content) {
    return void 0;
  }
  const contentBuf = typeof plaintextNode.content === "string" ? Buffer.from(plaintextNode.content, "binary") : Buffer.from(plaintextNode.content);
  const innerBytes = unwrapNewsletterScheduledMessage(contentBuf) ?? contentBuf;
  let message;
  try {
    message = import_WAProto.proto.Message.decode(innerBytes);
  } catch {
    return void 0;
  }
  const meta = (0, import_WABinary.getBinaryNodeChild)(node, "meta");
  const stSeconds = meta?.attrs.st ? Number(meta.attrs.st) : void 0;
  const createdSeconds = node.attrs.t ? Number(node.attrs.t) : void 0;
  const adminProfile = (0, import_WABinary.getBinaryNodeChild)(node, "admin_profile");
  return {
    id,
    channelJid,
    message,
    publishAtSeconds: Number.isFinite(stSeconds) ? stSeconds : void 0,
    publishAtMs: Number.isFinite(stSeconds) ? stSeconds * 1e3 : void 0,
    scheduledMessageId: node.attrs.server_id,
    createdTimestampMs: Number.isFinite(createdSeconds) ? createdSeconds * 1e3 : void 0,
    isSender: node.attrs.is_sender === "true" ? true : node.attrs.is_sender === "false" ? false : void 0,
    adminProfileId: adminProfile?.attrs.id,
    terminalReason: node.attrs.terminal_reason,
    text: textOf(message),
    raw: node
  };
};
const fetchChannelScheduledPosts = async (jid, options, deps) => {
  if (!Number.isInteger(options.count) || options.count < 1 || options.count > CHANNEL_SCHEDULE_FETCH_MAX_COUNT) {
    throw new import_boom.Boom(`count must be between 1 and ${CHANNEL_SCHEDULE_FETCH_MAX_COUNT}`, { statusCode: 400 });
  }
  if (options.before !== void 0) {
    const before = Number(options.before);
    if (!Number.isInteger(before) || before < 99 || before > 2147476647) {
      throw new import_boom.Boom("before must be a scheduled message id between 99 and 2147476647", { statusCode: 400 });
    }
  }
  const scheduledMessages = {
    tag: "scheduled_messages",
    attrs: { count: options.count.toString() }
  };
  if (options.before) {
    scheduledMessages.content = [{ tag: "scheduled_messages", attrs: { before: options.before } }];
  }
  const raw = await deps.query({
    tag: "iq",
    attrs: {
      id: deps.generateMessageTag(),
      type: "get",
      xmlns: "newsletter",
      to: jid
    },
    content: [scheduledMessages]
  });
  const updatesNode = (0, import_WABinary.getBinaryNodeChild)(raw, "scheduled_messages") ?? raw;
  const posts = (0, import_WABinary.getBinaryNodeChildren)(updatesNode, "message").map((node) => decodeChannelScheduledPost(node, jid)).filter((post) => !!post);
  return { posts, raw };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  CHANNEL_SCHEDULE_FETCH_MAX_COUNT,
  NEWSLETTER_SCHEDULED_MESSAGE_FIELD_NUMBER,
  SCHEDULED_MESSAGE_INNER_FIELD_NUMBER,
  cancelChannelPost,
  decodeChannelScheduledPost,
  fetchChannelScheduledPosts,
  rescheduleChannelPost,
  scheduleChannelPost,
  sendChannelPostNow,
  unwrapNewsletterScheduledMessage,
  wrapNewsletterScheduledMessage
});
