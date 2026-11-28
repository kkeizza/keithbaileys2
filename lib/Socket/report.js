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
var report_exports = {};
__export(report_exports, {
  buildSpamReportNode: () => buildSpamReportNode,
  buildTargetReportNode: () => buildTargetReportNode,
  reportAndBlock: () => reportAndBlock,
  reportChannelStatus: () => reportChannelStatus,
  reportContact: () => reportContact,
  reportEvent: () => reportEvent,
  reportGroup: () => reportGroup,
  reportNewsletter: () => reportNewsletter,
  reportSpam: () => reportSpam,
  reportStatus: () => reportStatus,
  reportTarget: () => reportTarget
});
module.exports = __toCommonJS(report_exports);
var import_crypto = require("crypto");
var import_WAProto = require("../../WAProto/index.js");
var import_Report = require("../Types/Report.js");
var import_reporting_utils = require("../Utils/reporting-utils.js");
var import_WABinary = require("../WABinary/index.js");
const TRACE_ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const generateTraceId = () => {
  const bytes = (0, import_crypto.randomBytes)(24);
  let id = "";
  for (const byte of bytes) {
    id += TRACE_ID_ALPHABET[byte % TRACE_ID_ALPHABET.length];
  }
  return id;
};
const mediaTypeOf = (message) => {
  if (!message) {
    return void 0;
  }
  if (message.videoMessage?.gifPlayback) {
    return "gif";
  }
  if (message.imageMessage) {
    return "image";
  }
  if (message.videoMessage) {
    return "video";
  }
  if (message.audioMessage) {
    return "audio";
  }
  return void 0;
};
const messageTimestamp = (message) => {
  const ts = message.messageTimestamp;
  if (!ts) {
    return "0";
  }
  return typeof ts === "number" ? String(ts) : ts.toString();
};
const resolveSpamFlow = (options, fallback) => options.spamFlow ?? options.flow ?? fallback;
const buildSpamMessageNode = (message, meJid) => {
  const senderJid = message.key.participantAlt ?? message.key.participant ?? (message.key.fromMe ? meJid : message.key.remoteJid);
  const isGroup = !!message.key.remoteJid && (0, import_WABinary.isJidGroup)(message.key.remoteJid);
  const messageAttrs = {
    id: message.key.id,
    t: messageTimestamp(message)
  };
  if (senderJid) {
    if (isGroup) {
      messageAttrs.from = message.key.remoteJid;
      messageAttrs.participant = senderJid;
    } else {
      messageAttrs.from = senderJid;
    }
  }
  const messageContent = [];
  if (message.message) {
    const raw = (0, import_reporting_utils.extractReportingTokenContentForMessage)(Buffer.from(import_WAProto.proto.Message.encode(message.message).finish()));
    if (raw && raw.length > 0) {
      const mediatype = mediaTypeOf(message.message);
      messageContent.push({
        tag: "raw",
        attrs: { v: "3", ...mediatype ? { mediatype } : {} },
        content: raw
      });
    }
  }
  return {
    tag: "message",
    attrs: messageAttrs,
    content: messageContent
  };
};
const buildSpamReportNode = (message, options, meJid) => {
  const spamListAttrs = {
    spam_flow: resolveSpamFlow(options, import_Report.SPAM_FLOWS.CHAT),
    wi_trace_id: options.traceId ?? generateTraceId()
  };
  if (options.groupJid) {
    spamListAttrs.jid = options.groupJid;
  }
  if (options.source) {
    spamListAttrs.source = options.source;
  }
  if (options.groupSubject) {
    spamListAttrs.subject = options.groupSubject;
  }
  return {
    tag: "iq",
    attrs: {
      xmlns: "spam",
      to: import_WABinary.S_WHATSAPP_NET,
      type: "set"
    },
    content: [
      {
        tag: "spam_list",
        attrs: spamListAttrs,
        content: [buildSpamMessageNode(message, meJid)]
      }
    ]
  };
};
const buildTargetReportNode = (jid, options = {}, meJid) => {
  const spamListAttrs = {
    spam_flow: resolveSpamFlow(options, import_Report.SPAM_FLOWS.OVERFLOW_MENU),
    wi_trace_id: options.traceId ?? generateTraceId(),
    jid
  };
  if (options.source) {
    spamListAttrs.source = options.source;
  }
  if (options.groupSubject) {
    spamListAttrs.subject = options.groupSubject;
  }
  return {
    tag: "iq",
    attrs: {
      xmlns: "spam",
      to: import_WABinary.S_WHATSAPP_NET,
      type: "set"
    },
    content: [
      {
        tag: "spam_list",
        attrs: spamListAttrs,
        content: (options.messages ?? []).map((message) => buildSpamMessageNode(message, meJid))
      }
    ]
  };
};
const parseReportId = (result) => {
  const report = (0, import_WABinary.getBinaryNodeChild)(result, "report");
  if (report) {
    if (report.attrs.id) {
      return report.attrs.id;
    }
    if (typeof report.content === "string" && report.content) {
      return report.content;
    }
  }
  const node = (0, import_WABinary.getBinaryNodeChild)(result, "report_id");
  if (!node?.content) {
    return null;
  }
  return typeof node.content === "string" ? node.content : node.content.toString();
};
const reportSpam = async (messages, deps, options = {}) => {
  const results = [];
  for (const message of messages) {
    const node = buildSpamReportNode(message, options, deps.meJid);
    const result = await deps.query(node);
    results.push({ reportId: parseReportId(result), messageId: message.key.id });
  }
  return results;
};
const reportTarget = async (jid, deps, options = {}) => {
  const node = buildTargetReportNode(jid, options, deps.meJid);
  const result = await deps.query(node);
  return {
    jid,
    flow: resolveSpamFlow(options, import_Report.SPAM_FLOWS.OVERFLOW_MENU),
    reported: true,
    reportId: parseReportId(result),
    node
  };
};
const reportContact = async (jid, messages, deps, options = {}) => {
  void jid;
  return reportSpam(messages, deps, { spamFlow: import_Report.SPAM_FLOWS.CHAT, ...options });
};
const reportGroup = async (jid, messages, deps, options = {}) => reportSpam(messages, deps, { spamFlow: import_Report.SPAM_FLOWS.GROUP_INFO, groupJid: jid, ...options });
const reportStatus = async (jid, messages, deps, options = {}) => {
  void jid;
  return reportSpam(messages, deps, { spamFlow: import_Report.SPAM_FLOWS.STATUS_POST, ...options });
};
const reportNewsletter = async (jid, messages, deps, options = {}) => {
  void jid;
  return reportSpam(messages, deps, { spamFlow: import_Report.SPAM_FLOWS.NEWSLETTER_INFO, ...options });
};
const reportChannelStatus = async (jid, messages, deps, options = {}) => {
  void jid;
  return reportSpam(messages, deps, { spamFlow: import_Report.SPAM_FLOWS.CHANNEL_STATUS, ...options });
};
const reportEvent = async (jid, messages, deps, options = {}) => {
  void jid;
  return reportSpam(messages, deps, { spamFlow: import_Report.SPAM_FLOWS.EVENT_INFO, ...options });
};
const reportAndBlock = async (jid, messages, deps, options = {}) => {
  if (!deps.updateBlockStatus) {
    throw new Error("reportAndBlock needs updateBlockStatus");
  }
  const results = await reportContact(jid, messages, deps, options);
  await deps.updateBlockStatus(jid, "block");
  return results;
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  buildSpamReportNode,
  buildTargetReportNode,
  reportAndBlock,
  reportChannelStatus,
  reportContact,
  reportEvent,
  reportGroup,
  reportNewsletter,
  reportSpam,
  reportStatus,
  reportTarget
});
