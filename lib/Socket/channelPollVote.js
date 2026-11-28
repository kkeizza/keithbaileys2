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
var channelPollVote_exports = {};
__export(channelPollVote_exports, {
  newsletterSendPollVote: () => newsletterSendPollVote
});
module.exports = __toCommonJS(channelPollVote_exports);
var import_boom = require("@hapi/boom");
var import_process_message = require("../Utils/process-message.js");
var import_WABinary = require("../WABinary/index.js");
const newsletterSendPollVote = async (jid, parentServerId, options, deps) => {
  const optionNames = Array.isArray(options) ? options : [options];
  if (!optionNames.length) {
    throw new import_boom.Boom("newsletterSendPollVote needs at least one option", { statusCode: 400 });
  }
  if (optionNames.some((name) => typeof name !== "string" || !name.length)) {
    throw new import_boom.Boom("newsletterSendPollVote needs non-empty option names", { statusCode: 400 });
  }
  if (parentServerId === void 0 || parentServerId === null || String(parentServerId).length === 0) {
    throw new import_boom.Boom("newsletterSendPollVote needs a parentServerId", { statusCode: 400 });
  }
  const messageId = deps.generateMessageTag();
  await deps.query({
    tag: "message",
    attrs: {
      to: jid,
      id: messageId,
      type: "poll",
      server_id: String(parentServerId)
    },
    content: [
      { tag: "meta", attrs: { polltype: "vote" } },
      { tag: "votes", attrs: {}, content: (0, import_process_message.buildNewsletterPollVotes)(optionNames) }
    ]
  });
  return { id: messageId };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  newsletterSendPollVote
});
