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
var payment_exports = {};
__export(payment_exports, {
  cancelPaymentRequest: () => cancelPaymentRequest,
  declinePaymentRequest: () => declinePaymentRequest,
  requestPayment: () => requestPayment,
  sendPayment: () => sendPayment,
  sendPaymentInvite: () => sendPaymentInvite
});
module.exports = __toCommonJS(payment_exports);
var import_boom = require("@hapi/boom");
var import_crypto = __toESM(require("crypto"), 0);
var import_WAProto = require("../../WAProto/index.js");
var import_Utils = require("../Utils/index.js");
const CURRENCY_DECIMALS = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  CLP: 0,
  ISK: 0,
  UGX: 0,
  XAF: 0,
  XOF: 0,
  BHD: 3,
  IQD: 3,
  JOD: 3,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  TND: 3
};
const decimalsFor = (currency) => CURRENCY_DECIMALS[currency.toUpperCase()] ?? 2;
const PAYMENT_REQUEST_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
const toUnixSeconds = (value, fallbackMs) => {
  if (value instanceof Date)
    return Math.floor(value.getTime() / 1e3);
  if (typeof value === "number")
    return Math.floor(value / 1e3);
  return Math.floor(fallbackMs / 1e3);
};
const defaultBackground = (background) => background ?? { id: "DEFAULT", placeholderArgb: 4293980400 };
const send = async (jid, content, deps) => {
  const messageSecret = import_crypto.default.randomBytes(32);
  const wrapped = (0, import_Utils.generateWAMessageFromContent)(jid, { messageContextInfo: { messageSecret }, ...content }, {
    userJid: deps.userJid
  });
  await deps.relayMessage(jid, wrapped.message, { messageId: wrapped.key.id });
  return { message: wrapped };
};
const requestPayment = async (jid, options, deps) => {
  if (!options.amount || options.amount <= 0) {
    throw new import_boom.Boom("payment request needs an amount greater than 0", { statusCode: 400 });
  }
  if (!options.currency) {
    throw new import_boom.Boom("payment request needs a currency code", { statusCode: 400 });
  }
  const decimals = decimalsFor(options.currency);
  const currencyCode = options.currency.toUpperCase();
  const noteMessage = options.note ? { extendedTextMessage: { text: options.note } } : void 0;
  return send(jid, {
    requestPaymentMessage: {
      currencyCodeIso4217: currencyCode,
      amount1000: Math.round(options.amount * 1e3),
      requestFrom: options.from || deps.meJid || deps.userJid || "",
      expiryTimestamp: toUnixSeconds(options.expiry, Date.now() + PAYMENT_REQUEST_TTL_MS),
      amount: {
        value: Math.round(options.amount * 10 ** decimals),
        offset: decimals,
        currencyCode
      },
      noteMessage,
      background: defaultBackground(options.background)
    }
  }, deps);
};
const sendPayment = async (jid, options, deps) => {
  if (!options.requestMessageKey?.id) {
    throw new import_boom.Boom("sendPayment needs the key of the payment request", { statusCode: 400 });
  }
  return send(jid, {
    sendPaymentMessage: {
      requestMessageKey: options.requestMessageKey,
      noteMessage: options.note ? { extendedTextMessage: { text: options.note } } : void 0,
      background: defaultBackground(options.background),
      transactionData: options.transactionData
    }
  }, deps);
};
const declinePaymentRequest = async (jid, requestMessageKey, deps) => {
  if (!requestMessageKey?.id) {
    throw new import_boom.Boom("declinePaymentRequest needs the key of the payment request", { statusCode: 400 });
  }
  return send(jid, { declinePaymentRequestMessage: { key: requestMessageKey } }, deps);
};
const cancelPaymentRequest = async (jid, requestMessageKey, deps) => {
  if (!requestMessageKey?.id) {
    throw new import_boom.Boom("cancelPaymentRequest needs the key of the payment request", { statusCode: 400 });
  }
  return send(jid, { cancelPaymentRequestMessage: { key: requestMessageKey } }, deps);
};
const sendPaymentInvite = async (jid, options = {}, deps) => {
  return send(jid, {
    paymentInviteMessage: {
      serviceType: options.serviceType ?? 3,
      expiryTimestamp: options.expiry ? toUnixSeconds(options.expiry, 0) : (0, import_Utils.unixTimestampSeconds)() + Math.floor(PAYMENT_REQUEST_TTL_MS / 1e3)
    }
  }, deps);
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  cancelPaymentRequest,
  declinePaymentRequest,
  requestPayment,
  sendPayment,
  sendPaymentInvite
});
