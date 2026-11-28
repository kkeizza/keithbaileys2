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
var channelStatus_exports = {};
__export(channelStatus_exports, {
  CHANNEL_STATUS_ECHO_TIMEOUT_MS: () => CHANNEL_STATUS_ECHO_TIMEOUT_MS,
  CHANNEL_STATUS_MAX_SERVER_ID: () => CHANNEL_STATUS_MAX_SERVER_ID,
  CHANNEL_STATUS_MIN_SERVER_ID: () => CHANNEL_STATUS_MIN_SERVER_ID,
  CHANNEL_STATUS_QUESTION_RESPONSES_DEFAULT_COUNT: () => CHANNEL_STATUS_QUESTION_RESPONSES_DEFAULT_COUNT,
  CHANNEL_STATUS_QUESTION_RESPONSES_MAX_COUNT: () => CHANNEL_STATUS_QUESTION_RESPONSES_MAX_COUNT,
  CHANNEL_STATUS_RESPONSES_MAX_COUNT: () => CHANNEL_STATUS_RESPONSES_MAX_COUNT,
  decodeChannelStatus: () => decodeChannelStatus,
  decodeChannelStatusResponse: () => decodeChannelStatusResponse,
  fetchChannelStatusResponses: () => fetchChannelStatusResponses,
  fetchChannelStatuses: () => fetchChannelStatuses,
  reactChannelStatus: () => reactChannelStatus,
  revokeChannelStatus: () => revokeChannelStatus,
  sendChannelStatus: () => sendChannelStatus,
  sendChannelStatusViewReceipt: () => sendChannelStatusViewReceipt
});
module.exports = __toCommonJS(channelStatus_exports);
var import_boom = require("@hapi/boom");
var import_WAProto = require("../../WAProto/index.js");
var import_generics = require("../Utils/generics.js");
var import_Utils = require("../Utils/index.js");
var import_WABinary = require("../WABinary/index.js");
const CHANNEL_STATUS_ECHO_TIMEOUT_MS = 1e4;
const decodeChannelStatus = (node) => {
  const from = node.attrs.from;
  if (!from?.endsWith("@newsletter")) {
    return void 0;
  }
  const plaintextNode = (0, import_WABinary.getBinaryNodeChild)(node, "plaintext");
  if (!plaintextNode?.content) {
    return void 0;
  }
  const contentBuf = typeof plaintextNode.content === "string" ? Buffer.from(plaintextNode.content, "binary") : Buffer.from(plaintextNode.content);
  let message;
  try {
    message = import_WAProto.proto.Message.decode(contentBuf);
  } catch {
    return void 0;
  }
  const extendedText = message.extendedTextMessage;
  return {
    id: node.attrs.id || "",
    channelJid: from,
    type: node.attrs.type || "text",
    serverId: node.attrs.server_id,
    messageTimestamp: +(node.attrs.t || 0),
    offline: !!node.attrs.offline,
    text: extendedText?.text || message.conversation || void 0,
    backgroundArgb: extendedText?.backgroundArgb ?? void 0,
    font: extendedText?.font ?? void 0,
    message
  };
};
const markQuestion = (message) => {
  let target = message;
  while (target && (target.viewOnceMessageV2 || target.viewOnceMessageV2Extension || target.viewOnceMessage)) {
    const wrapped = target.viewOnceMessageV2 || target.viewOnceMessageV2Extension || target.viewOnceMessage;
    target = wrapped?.message;
  }
  if (!target) {
    return;
  }
  const type = Object.keys(target).find((key) => key !== "messageContextInfo" && key !== "conversation");
  if (!type) {
    return;
  }
  const inner = target[type];
  if (inner && typeof inner === "object") {
    inner.contextInfo = { ...inner.contextInfo, isQuestion: true };
  }
};
const sendChannelStatus = async (jid, content, deps, options = {}) => {
  const { sendNode, waUploadToServer, userJid } = deps;
  let inner;
  if (options.interactionType === "question_response") {
    if (!options.parentServerId) {
      throw new import_boom.Boom("parentServerId is required to answer a status question", { statusCode: 400 });
    }
    const answerText = "text" in content ? content.text : void 0;
    if (!answerText) {
      throw new import_boom.Boom("a question_response status needs text content (the answer)", { statusCode: 400 });
    }
    inner = import_WAProto.proto.Message.create({
      statusQuestionAnswerMessage: {
        key: { remoteJid: jid, id: options.parentServerId, fromMe: false },
        text: answerText
      }
    });
  } else {
    inner = await (0, import_Utils.generateWAMessageContent)(content, { ...options, upload: waUploadToServer });
    if (content.question) {
      markQuestion(inner);
    }
    if (options.aiContent) {
      if (inner.imageMessage) {
        inner.imageMessage.imageSourceType = import_WAProto.proto.Message.ImageMessage.ImageSourceType.AI_GENERATED;
      } else if (inner.videoMessage) {
        inner.videoMessage.videoSourceType = import_WAProto.proto.Message.VideoMessage.VideoSourceType.AI_GENERATED;
      }
    }
  }
  const id = (0, import_generics.generateMessageIDV2)(userJid);
  const bytes = import_WAProto.proto.Message.encode(inner).finish();
  await sendNode({
    tag: "status",
    attrs: {
      to: jid,
      id,
      type: "text"
    },
    content: [{ tag: "plaintext", attrs: {}, content: bytes }]
  });
  return { id, channelJid: jid, message: inner };
};
const reactChannelStatus = async (jid, serverId, reaction, deps) => {
  await deps.query({
    tag: "message",
    attrs: {
      to: jid,
      ...reaction ? {} : { edit: "7" },
      type: "reaction",
      server_id: serverId,
      id: deps.generateMessageTag()
    },
    content: [
      {
        tag: "reaction",
        attrs: reaction ? { code: reaction } : {}
      }
    ]
  });
};
const revokeChannelStatus = async (jid, statusId, deps) => {
  return deps.query({
    tag: "iq",
    attrs: {
      id: deps.generateMessageTag(),
      type: "set",
      xmlns: "newsletter",
      to: jid
    },
    content: [{ tag: "revoke", attrs: { server_id: statusId } }]
  });
};
const fetchChannelStatuses = async (jid, options, deps) => {
  const attrs = { count: options.count.toString() };
  if (options.before) {
    attrs.before = options.before;
  }
  if (options.after) {
    attrs.after = options.after;
  }
  const raw = await deps.query({
    tag: "iq",
    attrs: {
      id: deps.generateMessageTag(),
      type: "get",
      xmlns: "newsletter",
      to: jid
    },
    content: [{ tag: "status_updates", attrs }]
  });
  const updatesNode = (0, import_WABinary.getBinaryNodeChild)(raw, "status_updates") ?? raw;
  const statuses = (0, import_WABinary.getBinaryNodeChildren)(updatesNode, "status").map((node) => decodeChannelStatus({
    ...node,
    attrs: { ...node.attrs, from: node.attrs.from || jid }
  })).filter((status) => !!status);
  return { statuses, raw };
};
const CHANNEL_STATUS_QUESTION_RESPONSES_DEFAULT_COUNT = 30;
const CHANNEL_STATUS_QUESTION_RESPONSES_MAX_COUNT = 1e3;
const CHANNEL_STATUS_RESPONSES_MAX_COUNT = 300;
const CHANNEL_STATUS_MIN_SERVER_ID = 99;
const CHANNEL_STATUS_MAX_SERVER_ID = 2147476647;
const decodeChannelStatusResponse = (node) => {
  const messageNode = (0, import_WABinary.getBinaryNodeChild)(node, "message");
  if (!messageNode) {
    return void 0;
  }
  let message;
  let text;
  const plaintextNode = (0, import_WABinary.getBinaryNodeChild)(messageNode, "plaintext");
  if (plaintextNode?.content) {
    const contentBuf = typeof plaintextNode.content === "string" ? Buffer.from(plaintextNode.content, "binary") : Buffer.from(plaintextNode.content);
    try {
      message = import_WAProto.proto.Message.decode(contentBuf);
    } catch {
      return void 0;
    }
    const extendedText = message.extendedTextMessage;
    text = extendedText?.text || message.conversation || void 0;
  }
  const senderNode = (0, import_WABinary.getBinaryNodeChild)(node, "sender");
  const metaNode = (0, import_WABinary.getBinaryNodeChild)(messageNode, "meta");
  const flagsNode = (0, import_WABinary.getBinaryNodeChild)(node, "flags");
  const hasFlag = (name) => {
    if (!flagsNode) {
      return false;
    }
    return !!(0, import_WABinary.getBinaryNodeChild)(flagsNode, name) || flagsNode.attrs[name] !== void 0;
  };
  const reactionsNode = (0, import_WABinary.getBinaryNodeChild)(node, "reactions");
  const reactionNode = reactionsNode ? (0, import_WABinary.getBinaryNodeChild)(reactionsNode, "reaction") : void 0;
  const pictureNode = senderNode ? (0, import_WABinary.getBinaryNodeChild)(senderNode, "picture") : void 0;
  return {
    id: messageNode.attrs.id || "",
    responseServerId: metaNode?.attrs.response_server_id,
    senderLid: senderNode?.attrs.lid,
    senderNotifyName: senderNode?.attrs.notify_name,
    senderPictureDirectPath: pictureNode?.attrs.direct_path,
    messageTimestamp: +(messageNode.attrs.t || 0),
    fromMe: messageNode.attrs.is_sender === "true",
    questionType: metaNode?.attrs.questiontype,
    text,
    message,
    replied: hasFlag("replied"),
    starred: hasFlag("starred"),
    reaction: reactionNode?.attrs.code,
    raw: node
  };
};
const fetchChannelStatusResponses = async (jid, serverId, options, deps) => {
  const kind = options.kind ?? "question";
  const count = options.count ?? CHANNEL_STATUS_QUESTION_RESPONSES_DEFAULT_COUNT;
  const serverIdNum = Number(serverId);
  if (!Number.isInteger(serverIdNum)) {
    throw new import_boom.Boom("serverId must be an integer server id", { statusCode: 400 });
  }
  if (kind === "question") {
    if (serverIdNum < 0) {
      throw new import_boom.Boom("serverId must not be negative", { statusCode: 400 });
    }
    if (count < 1 || count > CHANNEL_STATUS_QUESTION_RESPONSES_MAX_COUNT) {
      throw new import_boom.Boom(`count must be between 1 and ${CHANNEL_STATUS_QUESTION_RESPONSES_MAX_COUNT} for question responses`, { statusCode: 400 });
    }
  } else {
    if (serverIdNum < CHANNEL_STATUS_MIN_SERVER_ID || serverIdNum >= CHANNEL_STATUS_MAX_SERVER_ID + 1) {
      throw new import_boom.Boom(`serverId must be between ${CHANNEL_STATUS_MIN_SERVER_ID} and ${CHANNEL_STATUS_MAX_SERVER_ID} for status responses`, { statusCode: 400 });
    }
    if (count < 1 || count > CHANNEL_STATUS_RESPONSES_MAX_COUNT) {
      throw new import_boom.Boom(`count must be between 1 and ${CHANNEL_STATUS_RESPONSES_MAX_COUNT} for status responses`, { statusCode: 400 });
    }
    if (options.searchQuery !== void 0) {
      throw new import_boom.Boom("searchQuery is only supported for question responses", { statusCode: 400 });
    }
  }
  if (options.before !== void 0 && options.before.length === 0) {
    throw new import_boom.Boom("before must not be empty", { statusCode: 400 });
  }
  if (options.searchQuery !== void 0 && options.searchQuery.length === 0) {
    throw new import_boom.Boom("searchQuery must not be empty", { statusCode: 400 });
  }
  const responsesAttrs = { count: count.toString() };
  if (kind === "status") {
    responsesAttrs.type = "status";
  }
  if (serverIdNum >= CHANNEL_STATUS_MIN_SERVER_ID && serverIdNum <= CHANNEL_STATUS_MAX_SERVER_ID) {
    responsesAttrs.server_id = String(serverIdNum);
  }
  const children = [];
  if (options.before) {
    children.push({ tag: "question_responses", attrs: { before: options.before } });
  }
  if (options.filter) {
    children.push({
      tag: "question_responses",
      attrs: {},
      content: [
        {
          tag: "filters",
          attrs: {},
          content: [{ tag: options.filter, attrs: {} }]
        }
      ]
    });
  }
  if (options.searchQuery) {
    children.push({
      tag: "question_responses",
      attrs: {},
      content: [
        {
          tag: "search",
          attrs: { text: options.searchQuery }
        }
      ]
    });
  }
  const raw = await deps.query({
    tag: "iq",
    attrs: {
      id: deps.generateMessageTag(),
      type: "get",
      xmlns: "newsletter",
      to: jid
    },
    content: [{ tag: "question_responses", attrs: responsesAttrs, content: children }]
  });
  const responsesNode = (0, import_WABinary.getBinaryNodeChild)(raw, "question_responses") ?? raw;
  const responses = (0, import_WABinary.getBinaryNodeChildren)(responsesNode, "question_response").map((node) => decodeChannelStatusResponse(node)).filter((response) => !!response);
  return {
    responses,
    serverId: responsesNode.attrs.server_id,
    type: responsesNode.attrs.type,
    raw
  };
};
const sendChannelStatusViewReceipt = async (jid, receiptStanzaId, sortId, deps) => {
  if (!receiptStanzaId) {
    throw new import_boom.Boom("receiptStanzaId is required to send a channel status view receipt", { statusCode: 400 });
  }
  if (!Number.isInteger(sortId) || sortId <= 0) {
    throw new import_boom.Boom("sortId must be a positive integer", { statusCode: 400 });
  }
  await deps.sendNode({
    tag: "receipt",
    attrs: {
      to: jid,
      id: receiptStanzaId,
      type: "view",
      t: Math.floor(Date.now() / 1e3).toString()
    }
  });
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  CHANNEL_STATUS_ECHO_TIMEOUT_MS,
  CHANNEL_STATUS_MAX_SERVER_ID,
  CHANNEL_STATUS_MIN_SERVER_ID,
  CHANNEL_STATUS_QUESTION_RESPONSES_DEFAULT_COUNT,
  CHANNEL_STATUS_QUESTION_RESPONSES_MAX_COUNT,
  CHANNEL_STATUS_RESPONSES_MAX_COUNT,
  decodeChannelStatus,
  decodeChannelStatusResponse,
  fetchChannelStatusResponses,
  fetchChannelStatuses,
  reactChannelStatus,
  revokeChannelStatus,
  sendChannelStatus,
  sendChannelStatusViewReceipt
});
