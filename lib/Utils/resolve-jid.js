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
var resolve_jid_exports = {};
__export(resolve_jid_exports, {
  resolveJid: () => resolveJid,
  resolveJidCache: () => resolveJidCache,
  resolveJids: () => resolveJids
});
module.exports = __toCommonJS(resolve_jid_exports);
// resolveJid / resolveJids — LID -> phone-number JID resolution.
//
//   const jid = await resolveJid(sock, m)               // the message's sender
//   const jid = await resolveJid(sock, m, targetJid)    // an explicit target
//   const jids = await resolveJids(sock, m, [a, b, ...]) // many at once
//
// `m` may be a raw WebMessageInfo (key-based) or a serialized message
// (sender / quoted.sender / mentionedJid). Resolution order:
//   1. a PN the stanza already carries (participantPn / remoteJidAlt /
//      participantAlt / senderPn on the key),
//   2. a persistent in-memory LID -> phone cache,
//   3. signalRepository.lidMapping.getPNForLID(),
//   4. a group-metadata participant scan (for @lid inside a group).
// Returns a '...@s.whatsapp.net' JID, or null when unresolvable.
const resolveJidCache = /* @__PURE__ */ new Map();
const digitsOf = (jid) => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const asPnJid = (jid) => {
  if (!jid || !String(jid).endsWith("@s.whatsapp.net")) return null;
  const n = digitsOf(jid);
  return n ? n + "@s.whatsapp.net" : null;
};
const resolveJid = async (sock, m, target) => {
  const key = (m && typeof m === "object" ? m.key : null) || {};
  const chat = key.remoteJid || (m && typeof m === "object" ? m.chat : void 0) || null;
  const candidate = target || (m && typeof m === "object" ? m.sender : void 0) || key.participant || (m && typeof m === "object" && m.quoted ? m.quoted.sender : void 0) || (m && typeof m === "object" && Array.isArray(m.mentionedJid) ? m.mentionedJid[0] : void 0) || key.remoteJid || (typeof m === "string" ? m : null);
  const altPn = asPnJid(key.participantPn) || asPnJid(key.remoteJidAlt) || asPnJid(key.participantAlt) || asPnJid(key.senderPn);
  if (altPn && (!target || target === key.participant || target === key.remoteJid)) {
    if (candidate && String(candidate).endsWith("@lid")) resolveJidCache.set(digitsOf(candidate), digitsOf(altPn));
    return altPn;
  }
  const direct = asPnJid(candidate);
  if (direct) return direct;
  if (!candidate || !String(candidate).endsWith("@lid")) return null;
  const lidNum = digitsOf(candidate);
  const cached = resolveJidCache.get(lidNum);
  if (cached) return cached + "@s.whatsapp.net";
  try {
    const lidMapping = sock?.signalRepository?.lidMapping;
    if (lidMapping && typeof lidMapping.getPNForLID === "function") {
      for (const variant of [candidate, `${lidNum}:0@lid`, `${lidNum}@lid`]) {
        const pn = await lidMapping.getPNForLID(variant).catch(() => null);
        const n = digitsOf(pn);
        if (n && n.length >= 7 && n !== lidNum) {
          resolveJidCache.set(lidNum, n);
          return n + "@s.whatsapp.net";
        }
      }
    }
  } catch {
  }
  if (chat && chat.endsWith("@g.us") && typeof sock?.groupMetadata === "function") {
    try {
      const meta = await sock.groupMetadata(chat);
      for (const p of meta?.participants || []) {
        const pId = String(p.id || p.jid || "");
        const matches = digitsOf(p.lid || "") === lidNum || pId.endsWith("@lid") && digitsOf(pId) === lidNum;
        if (!matches) continue;
        const n = digitsOf(p.phoneNumber || p.pn || (pId.endsWith("@lid") ? "" : pId));
        if (n && n.length >= 7) {
          resolveJidCache.set(lidNum, n);
          return n + "@s.whatsapp.net";
        }
      }
    } catch {
    }
  }
  return null;
};
const resolveJids = async (sock, m, targets) => {
  if (!Array.isArray(targets)) return [];
  return Promise.all(targets.map((t) => resolveJid(sock, m, t).catch(() => null)));
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  resolveJid,
  resolveJidCache,
  resolveJids
});
