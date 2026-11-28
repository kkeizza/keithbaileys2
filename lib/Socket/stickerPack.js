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
var stickerPack_exports = {};
__export(stickerPack_exports, {
  sendStickerPack: () => sendStickerPack
});
module.exports = __toCommonJS(stickerPack_exports);
var import_boom = require("@hapi/boom");
var import_crypto = __toESM(require("crypto"), 0);
var import_promises = __toESM(require("fs/promises"), 0);
var import_WAProto = require("../../WAProto/index.js");
var import_Utils = require("../Utils/index.js");
var import_zip = require("../Utils/zip.js");
const MAX_STICKERS = 60;
const STICKER_PACK_ORIGIN = {
  FIRST_PARTY: 0,
  THIRD_PARTY: 1,
  USER_CREATED: 2
};
const readMedia = async (media) => {
  const { stream } = await (0, import_Utils.getStream)(media);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};
const uploadEncrypted = async (data, mediaType, mediaKey, deps) => {
  const { mediaKey: key, encFilePath, fileEncSha256, fileSha256, fileLength } = await (0, import_Utils.encryptedStream)(data, mediaType, {
    logger: deps.logger,
    mediaKey
  });
  try {
    const { directPath } = await deps.upload(encFilePath, {
      fileEncSha256B64: fileEncSha256.toString("base64"),
      mediaType
    });
    return { mediaKey: key, fileEncSha256, fileSha256, fileLength, directPath };
  } finally {
    await import_promises.default.unlink(encFilePath).catch(() => {
    });
  }
};
const sendStickerPack = async (jid, pack, deps) => {
  const { relayMessage, userJid, logger } = deps;
  if (!pack.name) {
    throw new import_boom.Boom("sticker pack needs a name", { statusCode: 400 });
  }
  if (!pack.stickers?.length || pack.stickers.length > MAX_STICKERS) {
    throw new import_boom.Boom(`sticker pack needs 1-${MAX_STICKERS} stickers`, { statusCode: 400 });
  }
  if (!pack.trayIcon) {
    throw new import_boom.Boom("sticker pack needs a tray icon", { statusCode: 400 });
  }
  const stickerPackId = pack.stickerPackId || import_crypto.default.randomUUID();
  const trayIconFileName = pack.trayIconFileName || "tray.png";
  logger?.debug({ stickerPackId, count: pack.stickers.length }, "building sticker pack");
  const stickerData = await Promise.all(pack.stickers.map((s) => readMedia(s.data)));
  const trayIconData = await readMedia(pack.trayIcon);
  const zip = (0, import_zip.createZip)([
    ...pack.stickers.map((sticker, i) => ({
      name: sticker.fileName || `sticker-${i}.webp`,
      data: stickerData[i]
    })),
    { name: trayIconFileName, data: trayIconData }
  ]);
  const coverData = pack.cover ? await readMedia(pack.cover) : trayIconData;
  const imageDataHash = pack.cover ? import_crypto.default.createHash("sha256").update(coverData).digest("base64") : void 0;
  const packUpload = await uploadEncrypted(zip, "sticker-pack", void 0, deps);
  const iconUpload = await uploadEncrypted(coverData, "thumbnail-sticker-pack", packUpload.mediaKey, deps);
  const messageSecret = import_crypto.default.randomBytes(32);
  const wrapped = (0, import_Utils.generateWAMessageFromContent)(jid, {
    messageContextInfo: { messageSecret },
    stickerPackMessage: {
      stickerPackId,
      name: pack.name,
      publisher: pack.publisher,
      packDescription: pack.description,
      stickers: pack.stickers.map((sticker, i) => ({
        fileName: sticker.fileName || `sticker-${i}.webp`,
        isAnimated: !!sticker.isAnimated,
        emojis: sticker.emojis || [],
        accessibilityLabel: sticker.accessibilityLabel || "",
        isLottie: !!sticker.isLottie,
        mimetype: sticker.mimetype || "image/webp"
      })),
      fileLength: packUpload.fileLength,
      fileSha256: packUpload.fileSha256,
      fileEncSha256: packUpload.fileEncSha256,
      mediaKey: packUpload.mediaKey,
      directPath: packUpload.directPath,
      mediaKeyTimestamp: (0, import_Utils.unixTimestampSeconds)(),
      trayIconFileName,
      imageDataHash,
      // the app hardcodes the thumbnail at 252x252
      thumbnailDirectPath: iconUpload.directPath,
      thumbnailSha256: iconUpload.fileSha256,
      thumbnailEncSha256: iconUpload.fileEncSha256,
      thumbnailHeight: 252,
      thumbnailWidth: 252,
      stickerPackSize: zip.length,
      stickerPackOrigin: STICKER_PACK_ORIGIN[pack.origin || "THIRD_PARTY"],
      caption: pack.caption
    }
  }, { userJid });
  await relayMessage(jid, wrapped.message, { messageId: wrapped.key.id });
  return { message: wrapped, stickerPackId };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  sendStickerPack
});
