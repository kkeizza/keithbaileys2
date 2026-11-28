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
var messages_send_exports = {};
__export(messages_send_exports, {
  buildRetryResendAddressing: () => buildRetryResendAddressing,
  buildStatusViewKey: () => buildStatusViewKey,
  closeFriendsStatusContent: () => closeFriendsStatusContent,
  isOwnDeviceJid: () => isOwnDeviceJid,
  makeMessagesSocket: () => makeMessagesSocket
});
module.exports = __toCommonJS(messages_send_exports);
var import_node_cache = __toESM(require("@cacheable/node-cache"), 0);
var import_boom = require("@hapi/boom");
var import_crypto = require("crypto");
var import_WAProto = require("../../WAProto/index.js");
var import_Defaults = require("../Defaults/index.js");
var import_Report = require("../Types/Report.js");
var import_Utils = require("../Utils/index.js");
var import_link_preview = require("../Utils/link-preview.js");
var import_make_mutex = require("../Utils/make-mutex.js");
var import_reporting_utils = require("../Utils/reporting-utils.js");
var import_tc_token_utils = require("../Utils/tc-token-utils.js");
var import_WABinary = require("../WABinary/index.js");
var import_WAUSync = require("../WAUSync/index.js");
var import_channelStatus = require("./channelStatus.js");
var import_channelPollVote = require("./channelPollVote.js");
var import_channelSchedule = require("./channelSchedule.js");
var import_newsletterDirectory = require("./newsletterDirectory.js");
var import_groupHistory = require("./groupHistory.js");
var import_giftedStatus = require("./gcstatus.js");
var import_newsletter = require("./newsletter.js");
var import_payment = require("./payment.js");
var import_report = require("./report.js");
var import_stickerPack = require("./stickerPack.js");
var import_username = require("./username.js");
const isOwnDeviceJid = (jid, meId, meLid) => (0, import_WABinary.isLidUser)(jid) || (0, import_WABinary.isHostedLidUser)(jid) ? !!meLid && (0, import_WABinary.areJidsSameUser)(jid, meLid) : (0, import_WABinary.areJidsSameUser)(jid, meId);
const buildRetryResendAddressing = (destinationJid, participantJid, meId, meLid) => {
  if ((0, import_WABinary.isJidGroup)(destinationJid)) {
    return { to: destinationJid, participant: participantJid };
  }
  if (isOwnDeviceJid(participantJid, meId, meLid)) {
    return { to: participantJid, recipient: destinationJid };
  }
  return { to: participantJid };
};
const closeFriendsStatusContent = (content) => {
  const existing = "contextInfo" in content ? content.contextInfo : void 0;
  return {
    ...content,
    contextInfo: {
      ...existing,
      statusAudienceMetadata: {
        audienceType: import_WAProto.proto.ContextInfo.StatusAudienceMetadata.AudienceType.CLOSE_FRIENDS
      }
    }
  };
};
const buildStatusViewKey = (key, participant) => ({
  ...key,
  fromMe: false,
  participant
});
const makeMessagesSocket = (config) => {
  const { logger, linkPreviewImageThumbnailWidth, generateHighQualityLinkPreview, options: httpRequestOptions, patchMessageBeforeSending, cachedGroupMetadata, enableRecentMessageCache, maxMsgRetryCount, getMessage } = config;
  const sock = (0, import_newsletter.makeNewsletterSocket)(config);
  const { ev, authState, messageMutex, signalRepository, upsertMessage, query, generateMessageTag, fetchPrivacySettings, sendNode, groupMetadata, groupToggleEphemeral, registerSocketEndHandler } = sock;
  const getLIDForPN = signalRepository.lidMapping.getLIDForPN.bind(signalRepository.lidMapping);
  const inFlightTcTokenIssuance = /* @__PURE__ */ new Set();
  const userDevicesCache = config.userDevicesCache || new import_node_cache.default({
    stdTTL: import_Defaults.DEFAULT_CACHE_TTLS.USER_DEVICES,
    // 5 minutes
    useClones: false
  });
  const devicesMutex = (0, import_make_mutex.makeMutex)();
  const messageRetryManager = enableRecentMessageCache ? new import_Utils.MessageRetryManager(logger, maxMsgRetryCount) : null;
  const encryptionMutex = (0, import_make_mutex.makeKeyedMutex)();
  let mediaConn;
  let mediaHost = import_Utils.DEF_MEDIA_HOST;
  const refreshMediaConn = async (forceGet = false) => {
    const media = await mediaConn;
    if (!media || forceGet || (/* @__PURE__ */ new Date()).getTime() - media.fetchDate.getTime() > media.ttl * 1e3) {
      mediaConn = (async () => {
        const result = await query({
          tag: "iq",
          attrs: {
            type: "set",
            xmlns: "w:m",
            to: import_WABinary.S_WHATSAPP_NET
          },
          content: [{ tag: "media_conn", attrs: {} }]
        });
        const mediaConnNode = (0, import_WABinary.getBinaryNodeChild)(result, "media_conn");
        const node = {
          hosts: (0, import_WABinary.getBinaryNodeChildren)(mediaConnNode, "host").map(({ attrs }) => ({
            hostname: attrs.hostname,
            maxContentLengthBytes: +attrs.maxContentLengthBytes
          })),
          auth: mediaConnNode.attrs.auth,
          ttl: +mediaConnNode.attrs.ttl,
          fetchDate: /* @__PURE__ */ new Date()
        };
        logger.debug("fetched media conn");
        if (node.hosts[0]) {
          mediaHost = node.hosts[0].hostname;
        }
        return node;
      })();
    }
    return mediaConn;
  };
  const sendReceipt = async (jid, participant, messageIds, type) => {
    if (!messageIds || messageIds.length === 0) {
      throw new import_boom.Boom("missing ids in receipt");
    }
    const node = {
      tag: "receipt",
      attrs: {
        id: messageIds[0]
      }
    };
    const isReadReceipt = type === "read" || type === "read-self";
    if (isReadReceipt) {
      node.attrs.t = (0, import_Utils.unixTimestampSeconds)().toString();
    }
    if (type === "sender" && ((0, import_WABinary.isPnUser)(jid) || (0, import_WABinary.isLidUser)(jid))) {
      node.attrs.recipient = jid;
      node.attrs.to = participant;
    } else {
      node.attrs.to = jid;
      if (participant) {
        node.attrs.participant = participant;
      }
    }
    if (type) {
      node.attrs.type = type;
    }
    const remainingMessageIds = messageIds.slice(1);
    if (remainingMessageIds.length) {
      node.content = [
        {
          tag: "list",
          attrs: {},
          content: remainingMessageIds.map((id) => ({
            tag: "item",
            attrs: { id }
          }))
        }
      ];
    }
    logger.debug({ attrs: node.attrs, messageIds }, "sending receipt for messages");
    await sendNode(node);
  };
  const sendReceipts = async (keys, type) => {
    const recps = (0, import_Utils.aggregateMessageKeysNotFromMe)(keys);
    for (const { jid, participant, messageIds } of recps) {
      await sendReceipt(jid, participant, messageIds, type);
    }
  };
  const readMessages = async (keys) => {
    const privacySettings = await fetchPrivacySettings();
    const readType = privacySettings.readreceipts === "all" ? "read" : "read-self";
    await sendReceipts(keys, readType);
  };
  const getUSyncDevices = async (jids, useCache, ignoreZeroDevices) => {
    const deviceResults = [];
    if (!useCache) {
      logger.debug("not using cache for devices");
    }
    const toFetch = [];
    const jidsWithUser = jids.map((jid) => {
      const decoded = (0, import_WABinary.jidDecode)(jid);
      const user = decoded?.user;
      const device = decoded?.device;
      const isExplicitDevice = typeof device === "number" && device >= 0;
      if (isExplicitDevice && user) {
        deviceResults.push({
          user,
          device,
          jid
        });
        return null;
      }
      jid = (0, import_WABinary.jidNormalizedUser)(jid);
      return { jid, user };
    }).filter((jid) => jid !== null);
    let mgetDevices;
    if (useCache && userDevicesCache.mget) {
      const usersToFetch = jidsWithUser.map((j) => j?.user).filter(Boolean);
      mgetDevices = await userDevicesCache.mget(usersToFetch);
    }
    for (const { jid, user } of jidsWithUser) {
      if (useCache) {
        const devices = mgetDevices?.[user] || (userDevicesCache.mget ? void 0 : await userDevicesCache.get(user));
        if (devices) {
          const devicesWithJid = devices.map((d) => ({
            ...d,
            jid: (0, import_WABinary.jidEncode)(d.user, d.server, d.device)
          }));
          deviceResults.push(...devicesWithJid);
          logger.trace({ user }, "using cache for devices");
        } else {
          toFetch.push(jid);
        }
      } else {
        toFetch.push(jid);
      }
    }
    if (!toFetch.length) {
      return deviceResults;
    }
    const requestedLidUsers = /* @__PURE__ */ new Set();
    for (const jid of toFetch) {
      if ((0, import_WABinary.isLidUser)(jid) || (0, import_WABinary.isHostedLidUser)(jid)) {
        const user = (0, import_WABinary.jidDecode)(jid)?.user;
        if (user)
          requestedLidUsers.add(user);
      }
    }
    const query2 = new import_WAUSync.USyncQuery().withContext("message").withDeviceProtocol().withLIDProtocol();
    for (const jid of toFetch) {
      query2.withUser(new import_WAUSync.USyncUser().withId(jid));
    }
    const result = await sock.executeUSyncQuery(query2);
    if (result) {
      const lidResults = result.list.filter((a) => !!a.lid);
      if (lidResults.length > 0) {
        logger.trace("Storing LID maps from device call");
        await signalRepository.lidMapping.storeLIDPNMappings(lidResults.map((a) => ({ lid: a.lid, pn: a.id })));
        try {
          const lids = lidResults.map((a) => a.lid);
          if (lids.length) {
            await assertSessions(lids, true);
          }
        } catch (e) {
          logger.warn({ e, count: lidResults.length }, "failed to assert sessions for newly mapped LIDs");
        }
      }
      const extracted = (0, import_Utils.extractDeviceJids)(result?.list, authState.creds.me.id, authState.creds.me.lid, ignoreZeroDevices);
      const deviceMap = {};
      for (const item of extracted) {
        deviceMap[item.user] = deviceMap[item.user] || [];
        deviceMap[item.user]?.push(item);
      }
      for (const [user, userDevices] of Object.entries(deviceMap)) {
        const isLidUser2 = requestedLidUsers.has(user);
        for (const item of userDevices) {
          const finalJid = isLidUser2 ? (0, import_WABinary.jidEncode)(user, item.server, item.device) : (0, import_WABinary.jidEncode)(item.user, item.server, item.device);
          deviceResults.push({
            ...item,
            jid: finalJid
          });
          logger.debug({
            user: item.user,
            device: item.device,
            finalJid,
            usedLid: isLidUser2
          }, "Processed device with LID priority");
        }
      }
      await devicesMutex.mutex(async () => {
        if (userDevicesCache.mset) {
          await userDevicesCache.mset(Object.entries(deviceMap).map(([key, value]) => ({ key, value })));
        } else {
          for (const key in deviceMap) {
            if (deviceMap[key])
              await userDevicesCache.set(key, deviceMap[key]);
          }
        }
      });
      const userDeviceUpdates = {};
      for (const [userId, devices] of Object.entries(deviceMap)) {
        if (devices && devices.length > 0) {
          userDeviceUpdates[userId] = devices.map((d) => d.device?.toString() || "0");
        }
      }
      if (Object.keys(userDeviceUpdates).length > 0) {
        try {
          await authState.keys.set({ "device-list": userDeviceUpdates });
          logger.debug({ userCount: Object.keys(userDeviceUpdates).length }, "stored user device lists for bulk migration");
        } catch (error) {
          logger.warn({ error }, "failed to store user device lists");
        }
      }
    }
    return deviceResults;
  };
  const updateMemberLabel = (jid, memberLabel) => {
    return relayMessage(jid, {
      protocolMessage: {
        type: import_WAProto.proto.Message.ProtocolMessage.Type.GROUP_MEMBER_LABEL_CHANGE,
        memberLabel: {
          label: memberLabel?.slice(0, 30),
          labelTimestamp: (0, import_Utils.unixTimestampSeconds)()
        }
      }
    }, {
      additionalNodes: [
        {
          tag: "meta",
          attrs: {
            tag_reason: "user_update",
            appdata: "member_tag"
          },
          content: void 0
        }
      ]
    });
  };
  const assertSessions = async (jids, force) => {
    let didFetchNewSession = false;
    const uniqueJids = [...new Set(jids)];
    const jidsRequiringFetch = [];
    logger.debug({ jids }, "assertSessions call with jids");
    for (const jid of uniqueJids) {
      if (!force) {
        const sessionValidation = await signalRepository.validateSession(jid);
        if (sessionValidation.exists) {
          continue;
        }
      }
      jidsRequiringFetch.push(jid);
    }
    if (jidsRequiringFetch.length) {
      const wireJids = [
        ...jidsRequiringFetch.filter((jid) => !!(0, import_WABinary.isLidUser)(jid) || !!(0, import_WABinary.isHostedLidUser)(jid)),
        ...(await signalRepository.lidMapping.getLIDsForPNs(jidsRequiringFetch.filter((jid) => !!(0, import_WABinary.isPnUser)(jid) || !!(0, import_WABinary.isHostedPnUser)(jid))) || []).map((a) => a.lid)
      ];
      logger.debug({ jidsRequiringFetch, wireJids }, "fetching sessions");
      const result = await query({
        tag: "iq",
        attrs: {
          xmlns: "encrypt",
          type: "get",
          to: import_WABinary.S_WHATSAPP_NET
        },
        content: [
          {
            tag: "key",
            attrs: {},
            content: wireJids.map((jid) => {
              const attrs = { jid };
              if (force)
                attrs.reason = "identity";
              return { tag: "user", attrs };
            })
          }
        ]
      });
      await (0, import_Utils.parseAndInjectE2ESessions)(result, signalRepository);
      didFetchNewSession = true;
    }
    return didFetchNewSession;
  };
  const sendPeerMessage = async (protocolMessage) => {
    if (!authState.creds.me?.id) {
      throw new import_boom.Boom("Not authenticated");
    }
    const meJid = (0, import_WABinary.jidNormalizedUser)(authState.creds.me.id);
    const isHistorySync = protocolMessage?.peerDataOperationRequestMessage?.peerDataOperationRequestType === import_WAProto.proto.Message.PeerDataOperationRequestType.HISTORY_SYNC_ON_DEMAND;
    const msgId = await relayMessage(meJid, { protocolMessage }, {
      additionalAttributes: {
        category: "peer",
        push_priority: "high_force",
        ...isHistorySync ? { privacy_sensitive: "1" } : {}
      },
      additionalNodes: [
        {
          tag: "meta",
          attrs: { appdata: "default" }
        }
      ]
    });
    return msgId;
  };
  const sendPeerDataOperationMessage = async (pdoMessage) => {
    return sendPeerMessage({
      peerDataOperationRequestMessage: pdoMessage,
      type: import_WAProto.proto.Message.ProtocolMessage.Type.PEER_DATA_OPERATION_REQUEST_MESSAGE
    });
  };
  const requestAppStateSyncKey = async (keyIds) => {
    if (!keyIds?.length) {
      throw new import_boom.Boom("At least one app state sync key ID is required", { statusCode: 400 });
    }
    const msgId = await sendPeerMessage({
      type: import_WAProto.proto.Message.ProtocolMessage.Type.APP_STATE_SYNC_KEY_REQUEST,
      appStateSyncKeyRequest: {
        keyIds: keyIds.map((keyId) => ({ keyId: Buffer.from(keyId, "base64") }))
      }
    });
    logger.info({ keyIds, msgId }, "requested app state sync keys from phone");
    return msgId;
  };
  const createParticipantNodes = async (recipientJids, message, extraAttrs, dsmMessage) => {
    if (!recipientJids.length) {
      return { nodes: [], shouldIncludeDeviceIdentity: false };
    }
    const patched = await patchMessageBeforeSending(message, recipientJids);
    const patchedMessages = Array.isArray(patched) ? patched : recipientJids.map((jid) => ({ recipientJid: jid, message: patched }));
    let shouldIncludeDeviceIdentity = false;
    const meId = authState.creds.me.id;
    const meLid = authState.creds.me?.lid;
    const meLidUser = meLid ? (0, import_WABinary.jidDecode)(meLid)?.user : null;
    const encryptionPromises = patchedMessages.map(async ({ recipientJid: jid, message: patchedMessage }) => {
      try {
        if (!jid)
          return null;
        let msgToEncrypt = patchedMessage;
        if (dsmMessage) {
          const { user: targetUser } = (0, import_WABinary.jidDecode)(jid);
          const { user: ownPnUser } = (0, import_WABinary.jidDecode)(meId);
          const ownLidUser = meLidUser;
          const isOwnUser = targetUser === ownPnUser || ownLidUser && targetUser === ownLidUser;
          const isExactSenderDevice = jid === meId || meLid && jid === meLid;
          if (isOwnUser && !isExactSenderDevice) {
            msgToEncrypt = dsmMessage;
            logger.debug({ jid, targetUser }, "Using DSM for own device");
          }
        }
        const bytes = (0, import_Utils.encodeWAMessage)(msgToEncrypt);
        const mutexKey = jid;
        const node = await encryptionMutex.mutex(mutexKey, async () => {
          const { type, ciphertext } = await signalRepository.encryptMessage({ jid, data: bytes });
          if (type === "pkmsg") {
            shouldIncludeDeviceIdentity = true;
          }
          return {
            tag: "to",
            attrs: { jid },
            content: [
              {
                tag: "enc",
                attrs: { v: "2", type, ...extraAttrs || {} },
                content: ciphertext
              }
            ]
          };
        });
        return node;
      } catch (err) {
        logger.error({ jid, err }, "Failed to encrypt for recipient");
        return null;
      }
    });
    const nodes = (await Promise.all(encryptionPromises)).filter((node) => node !== null);
    if (recipientJids.length > 0 && nodes.length === 0) {
      throw new import_boom.Boom("All encryptions failed", { statusCode: 500 });
    }
    return { nodes, shouldIncludeDeviceIdentity };
  };
  const relayMessage = async (jid, message, { messageId: msgId, participant, additionalAttributes, additionalNodes, useUserDevicesCache, useCachedGroupMetadata, statusJidList, addBizAttributes }) => {
    const meId = (0, import_Utils.assertMeId)(authState.creds);
    const meLid = authState.creds.me?.lid;
    const isRetryResend = Boolean(participant?.jid);
    let shouldIncludeDeviceIdentity = isRetryResend;
    const statusJid = "status@broadcast";
    const { user, server } = (0, import_WABinary.jidDecode)(jid);
    const isGroup = server === "g.us";
    const isStatus = jid === statusJid;
    const isLid = server === "lid";
    const isNewsletter = server === "newsletter";
    const isGroupOrStatus = isGroup || isStatus;
    const finalJid = jid;
    msgId = msgId || (0, import_Utils.generateMessageIDV2)(meId);
    useUserDevicesCache = useUserDevicesCache !== false;
    useCachedGroupMetadata = useCachedGroupMetadata !== false && !isStatus;
    const participants = [];
    const destinationJid = !isStatus ? finalJid : statusJid;
    const binaryNodeContent = [];
    const devices = [];
    let reportingMessage;
    const meMsg = {
      deviceSentMessage: {
        destinationJid,
        message
      },
      messageContextInfo: message.messageContextInfo
    };
    const extraAttrs = {};
    if (participant && !isGroup && !isStatus) {
      additionalAttributes = { ...additionalAttributes, device_fanout: "false" };
    }
    await authState.keys.transaction(async () => {
      const mediaType = getMediaType((0, import_Utils.normalizeMessageContent)(message) || message);
      if (mediaType) {
        extraAttrs["mediatype"] = mediaType;
      }
      if (isNewsletter) {
        const patched = patchMessageBeforeSending ? await patchMessageBeforeSending(message, []) : message;
        const bytes = (0, import_Utils.encodeNewsletterMessage)(patched);
        binaryNodeContent.push({
          tag: "plaintext",
          attrs: mediaType ? { mediatype: mediaType } : {},
          content: bytes
        });
        const stanza2 = {
          tag: "message",
          attrs: {
            to: jid,
            id: msgId,
            type: getMessageType(message),
            ...additionalAttributes || {}
          },
          content: binaryNodeContent
        };
        logger.debug({ msgId }, `sending newsletter message to ${jid}`);
        await sendNode(stanza2);
        return;
      }
      if ((0, import_Utils.normalizeMessageContent)(message)?.pinInChatMessage || (0, import_Utils.normalizeMessageContent)(message)?.reactionMessage) {
        extraAttrs["decrypt-fail"] = "hide";
      }
      if (isGroupOrStatus && !isRetryResend) {
        const [groupData, senderKeyMap] = await Promise.all([
          (async () => {
            let groupData2 = useCachedGroupMetadata && cachedGroupMetadata ? await cachedGroupMetadata(jid) : void 0;
            if (groupData2 && Array.isArray(groupData2?.participants)) {
              logger.trace({ jid, participants: groupData2.participants.length }, "using cached group metadata");
            } else if (!isStatus) {
              groupData2 = await groupMetadata(jid);
            }
            return groupData2;
          })(),
          (async () => {
            if (!participant && !isStatus) {
              const result = await authState.keys.get("sender-key-memory", [jid]);
              return result[jid] || {};
            }
            return {};
          })()
        ]);
        const participantsList = groupData ? groupData.participants.map((p) => p.id) : [];
        if (groupData?.ephemeralDuration && groupData.ephemeralDuration > 0) {
          additionalAttributes = {
            ...additionalAttributes,
            expiration: groupData.ephemeralDuration.toString()
          };
        }
        if (isStatus && statusJidList) {
          participantsList.push(...statusJidList);
        }
        const additionalDevices = await getUSyncDevices(participantsList, !!useUserDevicesCache, false);
        devices.push(...additionalDevices);
        if (isGroup) {
          additionalAttributes = {
            ...additionalAttributes,
            addressing_mode: groupData?.addressingMode || "lid"
          };
        }
        const patched = await patchMessageBeforeSending(message);
        if (Array.isArray(patched)) {
          throw new import_boom.Boom("Per-jid patching is not supported in groups");
        }
        const bytes = (0, import_Utils.encodeWAMessage)(patched);
        reportingMessage = patched;
        // Status broadcasts must always use the PN identity as the sender-key
        // name, exactly as npm keithbaileys does (it passes creds.me.id
        // straight to encryptGroupMessage). For status, groupData is
        // undefined and additionalAttributes carries no addressing_mode, so
        // the generic fallback below defaulted to "lid" and created the
        // status@broadcast sender key under the bot's LID SenderKeyName —
        // a different, orphaned key record that status recipients never
        // resolve, so status reactions resolved locally but were never
        // delivered/attributed. Groups keep their own addressing mode.
        const groupAddressingMode = isStatus ? "pn" : additionalAttributes?.["addressing_mode"] || groupData?.addressingMode || "lid";
        const groupSenderIdentity = groupAddressingMode === "lid" && meLid ? meLid : meId;
        const { ciphertext, senderKeyDistributionMessage } = await signalRepository.encryptGroupMessage({
          group: destinationJid,
          data: bytes,
          meId: groupSenderIdentity
        });
        const senderKeyRecipients = [];
        for (const device of devices) {
          const deviceJid = device.jid;
          const hasKey = !!senderKeyMap[deviceJid];
          if ((!hasKey || !!participant) && !(0, import_WABinary.isHostedLidUser)(deviceJid) && !(0, import_WABinary.isHostedPnUser)(deviceJid) && device.device !== 99) {
            senderKeyRecipients.push(deviceJid);
          }
        }
        if (senderKeyRecipients.length) {
          logger.debug({ senderKeyJids: senderKeyRecipients }, "sending new sender key");
          const senderKeyMsg = {
            senderKeyDistributionMessage: {
              axolotlSenderKeyDistributionMessage: senderKeyDistributionMessage,
              groupId: destinationJid
            }
          };
          const senderKeySessionTargets = senderKeyRecipients;
          await assertSessions(senderKeySessionTargets);
          const result = await createParticipantNodes(senderKeyRecipients, senderKeyMsg, extraAttrs);
          shouldIncludeDeviceIdentity = shouldIncludeDeviceIdentity || result.shouldIncludeDeviceIdentity;
          participants.push(...result.nodes);
          for (const { attrs } of result.nodes) {
            if (attrs.jid) {
              senderKeyMap[attrs.jid] = true;
            }
          }
        }
        binaryNodeContent.push({
          tag: "enc",
          attrs: { v: "2", type: "skmsg", ...extraAttrs },
          content: ciphertext
        });
        await authState.keys.set({ "sender-key-memory": { [jid]: senderKeyMap } });
      } else {
        let ownId = meId;
        if (isLid && meLid) {
          ownId = meLid;
          logger.debug({ to: jid, ownId }, "Using LID identity for @lid conversation");
        } else {
          logger.debug({ to: jid, ownId }, "Using PN identity for @s.whatsapp.net conversation");
        }
        const { user: ownUser } = (0, import_WABinary.jidDecode)(ownId);
        if (!participant) {
          const patchedForReporting = await patchMessageBeforeSending(message, [jid]);
          reportingMessage = Array.isArray(patchedForReporting) ? patchedForReporting.find((item) => item.recipientJid === jid) || patchedForReporting[0] : patchedForReporting;
        }
        if (!isRetryResend) {
          const targetUserServer = isLid ? "lid" : "s.whatsapp.net";
          devices.push({
            user,
            device: 0,
            jid: (0, import_WABinary.jidEncode)(user, targetUserServer, 0)
            // rajeh, todo: this entire logic is convoluted and weird.
          });
          if (user !== ownUser) {
            const ownUserServer = isLid ? "lid" : "s.whatsapp.net";
            const ownUserForAddressing = isLid && meLid ? (0, import_WABinary.jidDecode)(meLid).user : (0, import_WABinary.jidDecode)(meId).user;
            devices.push({
              user: ownUserForAddressing,
              device: 0,
              jid: (0, import_WABinary.jidEncode)(ownUserForAddressing, ownUserServer, 0)
            });
          }
          if (additionalAttributes?.["category"] !== "peer") {
            devices.length = 0;
            const senderIdentity = isLid && meLid ? (0, import_WABinary.jidEncode)((0, import_WABinary.jidDecode)(meLid)?.user, "lid", void 0) : (0, import_WABinary.jidEncode)((0, import_WABinary.jidDecode)(meId)?.user, "s.whatsapp.net", void 0);
            const sessionDevices = await getUSyncDevices([senderIdentity, jid], true, false);
            devices.push(...sessionDevices);
            logger.debug({
              deviceCount: devices.length,
              devices: devices.map((d) => `${d.user}:${d.device}@${(0, import_WABinary.jidDecode)(d.jid)?.server}`)
            }, "Device enumeration complete with unified addressing");
          }
        }
        const allRecipients = [];
        const meRecipients = [];
        const otherRecipients = [];
        const { user: mePnUser } = (0, import_WABinary.jidDecode)(meId);
        const { user: meLidUser } = meLid ? (0, import_WABinary.jidDecode)(meLid) : { user: null };
        for (const { user: user2, jid: jid2 } of devices) {
          const isExactSenderDevice = jid2 === meId || meLid && jid2 === meLid;
          if (isExactSenderDevice) {
            logger.debug({ jid: jid2, meId, meLid }, "Skipping exact sender device (whatsmeow pattern)");
            continue;
          }
          const isMe = user2 === mePnUser || user2 === meLidUser;
          if (isMe) {
            meRecipients.push(jid2);
          } else {
            otherRecipients.push(jid2);
          }
          allRecipients.push(jid2);
        }
        await assertSessions(allRecipients);
        const [{ nodes: meNodes, shouldIncludeDeviceIdentity: s1 }, { nodes: otherNodes, shouldIncludeDeviceIdentity: s2 }] = await Promise.all([
          // For own devices: use DSM if available (1:1 chats only)
          createParticipantNodes(meRecipients, meMsg || message, extraAttrs),
          createParticipantNodes(otherRecipients, message, extraAttrs, meMsg)
        ]);
        participants.push(...meNodes);
        participants.push(...otherNodes);
        if (meRecipients.length > 0 || otherRecipients.length > 0) {
          extraAttrs["phash"] = (0, import_Utils.generateParticipantHashV2)([...meRecipients, ...otherRecipients]);
        }
        shouldIncludeDeviceIdentity = shouldIncludeDeviceIdentity || s1 || s2;
      }
      if (isRetryResend) {
        const isMe = isOwnDeviceJid(participant.jid, meId, meLid);
        let messageToSend = message;
        if (isGroupOrStatus) {
          let groupSenderIdentity;
          if (meLid && await signalRepository.hasSenderKey({ group: destinationJid, meId: meLid })) {
            groupSenderIdentity = meLid;
          } else if (await signalRepository.hasSenderKey({ group: destinationJid, meId })) {
            groupSenderIdentity = meId;
          }
          if (groupSenderIdentity) {
            try {
              const skdm = await signalRepository.getSenderKeyDistributionMessage({
                group: destinationJid,
                meId: groupSenderIdentity
              });
              messageToSend = {
                ...message,
                senderKeyDistributionMessage: {
                  groupId: destinationJid,
                  axolotlSenderKeyDistributionMessage: skdm
                }
              };
            } catch (err) {
              logger.warn({ err, jid: destinationJid }, "failed to build SKDM for retry, sending without it");
            }
          }
        }
        const encodedMessageToSend = isMe ? (0, import_Utils.encodeWAMessage)({
          deviceSentMessage: {
            destinationJid,
            message: messageToSend
          }
        }) : (0, import_Utils.encodeWAMessage)(messageToSend);
        await assertSessions([participant.jid]);
        const { type, ciphertext: encryptedContent } = await signalRepository.encryptMessage({
          data: encodedMessageToSend,
          jid: participant.jid
        });
        binaryNodeContent.push({
          tag: "enc",
          attrs: {
            v: "2",
            type,
            count: participant.count.toString()
          },
          content: encryptedContent
        });
      }
      if (participants.length) {
        if (additionalAttributes?.["category"] === "peer") {
          const peerNode = participants[0]?.content?.[0];
          if (peerNode) {
            binaryNodeContent.push(peerNode);
          }
        } else {
          binaryNodeContent.push({
            tag: "participants",
            attrs: {},
            content: participants
          });
        }
      }
      const stanza = {
        tag: "message",
        attrs: {
          id: msgId,
          to: destinationJid,
          type: getMessageType(message),
          ...additionalAttributes || {}
        },
        content: binaryNodeContent
      };
      if (participant) {
        Object.assign(stanza.attrs, buildRetryResendAddressing(destinationJid, participant.jid, meId, meLid));
      } else {
        stanza.attrs.to = destinationJid;
      }
      if (shouldIncludeDeviceIdentity) {
        ;
        stanza.content.push({
          tag: "device-identity",
          attrs: {},
          content: (0, import_Utils.encodeSignedDeviceIdentity)(authState.creds.account, true)
        });
        logger.debug({ jid }, "adding device identity");
      }
      if ((0, import_Utils.isViewOnceMessage)(message)) {
        ;
        stanza.content.push({ tag: "meta", attrs: { view_once: "true" } });
      }
      if (!isNewsletter && !isRetryResend && reportingMessage?.messageContextInfo?.messageSecret && (0, import_reporting_utils.shouldIncludeReportingToken)(reportingMessage)) {
        try {
          const encoded = (0, import_Utils.encodeWAMessage)(reportingMessage);
          const reportingKey = {
            id: msgId,
            fromMe: true,
            remoteJid: destinationJid,
            participant: participant?.jid
          };
          const reportingNode = await (0, import_reporting_utils.getMessageReportingToken)(encoded, reportingMessage, reportingKey);
          if (reportingNode) {
            ;
            stanza.content.push(reportingNode);
            logger.trace({ jid }, "added reporting token to message");
          }
        } catch (error) {
          logger.warn({ jid, trace: error?.stack }, "failed to attach reporting token");
        }
      }
      const isPeerMessage = additionalAttributes?.["category"] === "peer";
      const is1on1Send = !isGroup && !isRetryResend && !isStatus && !isNewsletter && !isPeerMessage;
      const tcTokenJid = is1on1Send ? await (0, import_tc_token_utils.resolveTcTokenJid)(destinationJid, getLIDForPN) : destinationJid;
      const contactTcTokenData = is1on1Send ? await authState.keys.get("tctoken", [tcTokenJid]) : {};
      const existingTokenEntry = contactTcTokenData[tcTokenJid];
      let tcTokenBuffer = existingTokenEntry?.token;
      if (tcTokenBuffer?.length && (0, import_tc_token_utils.isTcTokenExpired)(existingTokenEntry?.timestamp)) {
        logger.debug({ jid: destinationJid, timestamp: existingTokenEntry?.timestamp }, "tctoken expired, clearing");
        tcTokenBuffer = void 0;
        const cleared = existingTokenEntry?.senderTimestamp !== void 0 ? { token: Buffer.alloc(0), senderTimestamp: existingTokenEntry.senderTimestamp } : null;
        try {
          await authState.keys.set({ tctoken: { [tcTokenJid]: cleared } });
        } catch (err) {
          logger.debug({ jid: destinationJid, err: err?.message }, "failed to persist tctoken expiry cleanup");
        }
      }
      if (tcTokenBuffer?.length && sock.serverProps.privacyTokenOn1to1) {
        ;
        stanza.content.push({
          tag: "tctoken",
          attrs: {},
          content: tcTokenBuffer
        });
      }
      let alreadyHasBizNode = false;
      if (additionalNodes && additionalNodes.length > 0) {
        ;
        stanza.content.push(...additionalNodes);
        alreadyHasBizNode = !addBizAttributes && additionalNodes.some((node) => node.tag === "biz");
      }
      const normalizedMsg = (0, import_Utils.normalizeMessageContent)(message);
      if (normalizedMsg && (!alreadyHasBizNode && (0, import_Utils.shouldIncludeBizBinaryNode)(normalizedMsg) || addBizAttributes)) {
        ;
        stanza.content.push((0, import_WABinary.getBizBinaryNode)(normalizedMsg));
      }
      logger.debug({ msgId }, `sending message to ${participants.length} devices`);
      await sendNode(stanza);
      const isProtocolMsg = !!(0, import_Utils.normalizeMessageContent)(message)?.protocolMessage;
      const isBotOrPSA = destinationJid === import_WABinary.PSA_WID || (0, import_WABinary.isJidBot)(destinationJid) || (0, import_WABinary.isJidMetaAI)(destinationJid);
      if (is1on1Send && !isProtocolMsg && !isBotOrPSA && (0, import_tc_token_utils.shouldSendNewTcToken)(existingTokenEntry?.senderTimestamp) && !inFlightTcTokenIssuance.has(tcTokenJid)) {
        inFlightTcTokenIssuance.add(tcTokenJid);
        const issueTimestamp = (0, import_Utils.unixTimestampSeconds)();
        const getPNForLID = signalRepository.lidMapping.getPNForLID.bind(signalRepository.lidMapping);
        (0, import_tc_token_utils.resolveIssuanceJid)(destinationJid, sock.serverProps.lidTrustedTokenIssueToLid, getLIDForPN, getPNForLID).then((issueJid) => issuePrivacyTokens([issueJid], issueTimestamp)).then(async (result) => {
          await (0, import_tc_token_utils.storeTcTokensFromIqResult)({
            result,
            fallbackJid: tcTokenJid,
            keys: authState.keys,
            getLIDForPN
          });
          const currentData = await authState.keys.get("tctoken", [tcTokenJid]);
          const currentEntry = currentData[tcTokenJid];
          const indexWrite = await (0, import_tc_token_utils.buildMergedTcTokenIndexWrite)(authState.keys, [tcTokenJid]);
          await authState.keys.set({
            tctoken: {
              [tcTokenJid]: {
                token: Buffer.alloc(0),
                ...currentEntry,
                senderTimestamp: issueTimestamp
              },
              ...indexWrite
            }
          });
        }).catch((err) => {
          logger.debug({ jid: destinationJid, err: err?.message }, "fire-and-forget tctoken issuance failed");
        }).finally(() => {
          inFlightTcTokenIssuance.delete(tcTokenJid);
        });
      }
      if (messageRetryManager && !participant) {
        messageRetryManager.addRecentMessage(destinationJid, msgId, message);
      }
    }, meId);
    return msgId;
  };
  const getMessageType = (message) => {
    const normalizedMessage = (0, import_Utils.normalizeMessageContent)(message);
    if (!normalizedMessage)
      return "text";
    if (normalizedMessage.reactionMessage || normalizedMessage.encReactionMessage) {
      return "reaction";
    }
    if (normalizedMessage.pollCreationMessage || normalizedMessage.pollCreationMessageV2 || normalizedMessage.pollCreationMessageV3 || normalizedMessage.pollUpdateMessage || normalizedMessage.pollAddOptionMessage) {
      return "poll";
    }
    if (normalizedMessage.eventMessage) {
      return "event";
    }
    if (getMediaType(normalizedMessage) !== "") {
      return "media";
    }
    return "text";
  };
  const getMediaType = (message) => {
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
  const issuePrivacyTokens = async (jids, timestamp) => {
    const t = (timestamp ?? (0, import_Utils.unixTimestampSeconds)()).toString();
    const result = await query({
      tag: "iq",
      attrs: {
        to: import_WABinary.S_WHATSAPP_NET,
        type: "set",
        xmlns: "privacy"
      },
      content: [
        {
          tag: "tokens",
          attrs: {},
          content: jids.map((jid) => ({
            tag: "token",
            attrs: {
              jid: (0, import_WABinary.jidNormalizedUser)(jid),
              t,
              type: "trusted_contact"
            }
          }))
        }
      ]
    });
    return result;
  };
  const waUploadToServer = (0, import_Utils.getWAUploadToServer)(config, refreshMediaConn);
  const giftedStatus = new import_giftedStatus(import_Utils, waUploadToServer, relayMessage, config, sock);
  const waitForMsgMediaUpdate = (0, import_Utils.bindWaitForEvent)(ev, "messages.media-update");
  registerSocketEndHandler(() => {
    if (!config.userDevicesCache && userDevicesCache.close) {
      userDevicesCache.close();
    }
    mediaConn = void 0;
    if (messageRetryManager) {
      messageRetryManager.clear();
    }
  });
  const usernameDeps = {
    query,
    generateMessageTag,
    executeUSyncQuery: sock.executeUSyncQuery
  };
  const reportDeps = {
    query,
    meJid: authState.creds.me?.id,
    updateBlockStatus: sock.updateBlockStatus
  };
  const stickerPackDeps = {
    relayMessage,
    upload: waUploadToServer,
    userJid: authState.creds.me?.id,
    logger
  };
  const paymentDeps = {
    relayMessage,
    userJid: authState.creds.me?.id,
    meJid: authState.creds.me?.id
  };
  const deleteMessage = async (jid, key) => {
    const fullMsg = await (0, import_Utils.generateWAMessage)(jid, { delete: key }, {
      logger,
      userJid: authState.creds.me.id,
      upload: waUploadToServer,
      messageId: (0, import_Utils.generateMessageIDV2)(sock.user?.id)
    });
    await relayMessage(jid, fullMsg.message, {
      messageId: fullMsg.key.id,
      additionalAttributes: {
        // group + not the author => delete as an admin
        edit: (0, import_WABinary.isJidGroup)(key.remoteJid) && !key.fromMe ? "8" : "7"
      }
    });
    if (config.emitOwnEvents) {
      process.nextTick(async () => {
        await messageMutex.mutex(() => upsertMessage(fullMsg, "append"));
      });
    }
    return fullMsg;
  };
  const sendMessage = async (jid, content, options = {}) => {
    const userJid = authState.creds.me.id;
    if (typeof content === "object" && "disappearingMessagesInChat" in content && typeof content["disappearingMessagesInChat"] !== "undefined" && (0, import_WABinary.isJidGroup)(jid)) {
      const { disappearingMessagesInChat } = content;
      const value = typeof disappearingMessagesInChat === "boolean" ? disappearingMessagesInChat ? import_Defaults.WA_DEFAULT_EPHEMERAL : 0 : disappearingMessagesInChat;
      await groupToggleEphemeral(jid, value);
    } else if (typeof content === "object" && content.groupStatusMessage) {
      return giftedStatus.handleGroupStory(content, jid, options.quoted);
    } else if (typeof content === "object" && Array.isArray(content.album)) {
      const albumMessages = await (0, import_Utils.prepareAlbumMessageContent)(jid, content.album, {
        sock: { relayMessage, waUploadToServer },
        logger,
        userJid,
        getUrlInfo: (text) => (0, import_link_preview.getUrlInfo)(text, {
          thumbnailWidth: linkPreviewImageThumbnailWidth,
          fetchOpts: { timeout: 3e3, ...httpRequestOptions || {} },
          logger,
          uploadImage: generateHighQualityLinkPreview ? waUploadToServer : void 0
        }),
        getProfilePicUrl: sock.profilePictureUrl,
        getCallLink: sock.createCallLink,
        mediaCache: config.mediaCache,
        options: config.options,
        messageId: (0, import_Utils.generateMessageIDV2)(sock.user?.id),
        ...options
      });
      for (const media of albumMessages) {
        await (0, import_Utils.delay)(options.delay || 500);
        await relayMessage(jid, media.message, {
          messageId: media.key.id,
          useCachedGroupMetadata: options.useCachedGroupMetadata,
          additionalAttributes: {},
          statusJidList: options.statusJidList,
          additionalNodes: options.additionalNodes
        });
      }
      return albumMessages;
    } else {
      const fullMsg = await (0, import_Utils.generateWAMessage)(jid, content, {
        logger,
        userJid,
        getUrlInfo: (text) => (0, import_link_preview.getUrlInfo)(text, {
          thumbnailWidth: linkPreviewImageThumbnailWidth,
          fetchOpts: {
            timeout: 3e3,
            ...httpRequestOptions || {}
          },
          logger,
          uploadImage: generateHighQualityLinkPreview ? waUploadToServer : void 0
        }),
        //TODO: CACHE
        getProfilePicUrl: sock.profilePictureUrl,
        getCallLink: sock.createCallLink,
        upload: waUploadToServer,
        mediaCache: config.mediaCache,
        options: config.options,
        messageId: (0, import_Utils.generateMessageIDV2)(sock.user?.id),
        ...options
      });
      const isEventMsg = "event" in content && !!content.event;
      const isDeleteMsg = "delete" in content && !!content.delete;
      const isEditMsg = "edit" in content && !!content.edit;
      const isPinMsg = "pin" in content && !!content.pin;
      const isPollMessage = "poll" in content && !!content.poll;
      const additionalAttributes = {};
      const additionalNodes = [];
      if (isDeleteMsg) {
        if ((0, import_WABinary.isJidGroup)(content.delete?.remoteJid) && !content.delete?.fromMe) {
          additionalAttributes.edit = "8";
        } else {
          additionalAttributes.edit = "7";
        }
      } else if (isEditMsg) {
        additionalAttributes.edit = "1";
      } else if (isPinMsg) {
        additionalAttributes.edit = "2";
      } else if (isPollMessage) {
        additionalNodes.push({
          tag: "meta",
          attrs: {
            polltype: "creation"
          }
        });
      } else if (isEventMsg) {
        additionalNodes.push({
          tag: "meta",
          attrs: {
            event_type: "creation"
          }
        });
      }
      if (!(0, import_WABinary.isJidGroup)(jid) && ("nativeFlow" in content || "interactiveButtons" in content)) {
        // NOTE: do NOT stamp a <bot biz_bot="1"/> node here. That node marks
        // the stanza as bot-authored; on an ordinary private chat it gets the
        // message stuck / never rendered on the receiving end (this is why
        // native-flow cards sent via sendMessage resolved but never arrived).
        // keithbaileys (npm) only adds that node when relayMessage is called
        // with an explicit opt-in AI flag, never by default.
        if (content.nativeFlow || content.interactiveButtons) {
          additionalNodes.push({
            tag: "biz",
            attrs: {},
            content: [{
              tag: "interactive",
              attrs: { type: "native_flow", v: "1" },
              content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }]
            }]
          });
        }
      }
      await relayMessage(jid, fullMsg.message, {
        messageId: fullMsg.key.id,
        useCachedGroupMetadata: options.useCachedGroupMetadata,
        additionalAttributes,
        statusJidList: options.statusJidList,
        additionalNodes
      });
      if (config.emitOwnEvents) {
        process.nextTick(async () => {
          await messageMutex.mutex(() => upsertMessage(fullMsg, "append"));
        });
      }
      return fullMsg;
    }
  };
  const pinMessage = async (jid, key, duration = 86400) => {
    if (key.remoteJid && key.remoteJid !== jid) {
      throw new Error(`refusing to pin message ${key.id}: it belongs to ${key.remoteJid}, not ${jid}`);
    }
    const found = typeof getMessage === "function" ? await getMessage({ ...key, remoteJid: jid }) : void 0;
    if (!found) {
      throw new Error(`refusing to pin message ${key.id} in ${jid}: message not found in this chat`);
    }
    return sendMessage(jid, { pin: key, type: import_WAProto.proto.PinInChat.Type.PIN_FOR_ALL, time: duration });
  };
  const unpinMessage = async (jid, key) => {
    return sendMessage(jid, { pin: key, type: import_WAProto.proto.PinInChat.Type.UNPIN_FOR_ALL });
  };
  const sendPersonalStatus = async (content, options = {}) => {
    return sendMessage("status@broadcast", content, options);
  };
  const sendCloseFriendsStatus = async (content, closeFriendJids, options = {}) => {
    return sendMessage("status@broadcast", closeFriendsStatusContent(content), {
      ...options,
      statusJidList: closeFriendJids
    });
  };
  const markStatusViewed = async (key, participant) => {
    await readMessages([buildStatusViewKey(key, participant ?? authState.creds.me?.id)]);
  };
  const reactToStatus = async (jid, key, emoji, statusJidList) => {
    return sendMessage(jid, { react: { key, text: emoji } }, statusJidList ? { statusJidList } : {});
  };
  const reportSpamSocket = (targetOrMessages, options = {}) => typeof targetOrMessages === "string" ? (0, import_report.reportTarget)(targetOrMessages, reportDeps, options) : (0, import_report.reportSpam)(targetOrMessages, reportDeps, options);
  const sendPollVote = async (jid, pollCreationMessageKey, options, pollInfo) => {
    const meIdNormalised = (0, import_WABinary.jidNormalizedUser)((0, import_Utils.assertMeId)(authState.creds));
    const meLidNormalised = authState.creds.me?.lid ? (0, import_WABinary.jidNormalizedUser)(authState.creds.me.lid) : null;
    const pollMsgId = pollCreationMessageKey.id;
    if (!pollMsgId) {
      throw new import_boom.Boom("pollCreationMessageKey needs an id", { statusCode: 400 });
    }
    const optionNames = Array.isArray(options) ? options : [options];
    if (!optionNames.length) {
      throw new import_boom.Boom("sendPollVote needs at least one option", { statusCode: 400 });
    }
    const creatorJid = pollInfo.creatorJid || (0, import_Utils.getKeyAuthor)(pollCreationMessageKey, meIdNormalised);
    const voterJid = (creatorJid.endsWith("@lid") || pollCreationMessageKey.participant?.endsWith("@lid") || pollCreationMessageKey.addressingMode === "lid") && meLidNormalised ? meLidNormalised : meIdNormalised;
    const vote = (0, import_Utils.encryptPollVote)({ selectedOptions: optionNames.map((name) => (0, import_Utils.sha256)(Buffer.from(name))) }, {
      pollCreatorJid: creatorJid,
      pollMsgId,
      pollEncKey: pollInfo.messageSecret,
      voterJid
    });
    return sendMessage(jid, {
      pollUpdateMessage: {
        pollCreationMessageKey,
        vote,
        senderTimestampMs: Date.now()
      }
    });
  };
  return {
    ...sock,
    userDevicesCache,
    devicesMutex,
    issuePrivacyTokens,
    assertSessions,
    relayMessage,
    sendGroupStatus: (jid, content, options = {}) => giftedStatus.sendGroupStatus(jid, content, options),
    sendChannelStatus: (jid, content, options = {}) => (0, import_channelStatus.sendChannelStatus)(jid, content, {
      sendNode,
      waUploadToServer,
      userJid: authState.creds.me?.id
    }, options),
    newsletterSendStatus: async (jid, content, options = {}) => {
      const sent = await (0, import_channelStatus.sendChannelStatus)(jid, content, {
        sendNode,
        waUploadToServer,
        userJid: authState.creds.me?.id
      }, options);
      const newsletterStatusServerId = await new Promise((resolve) => {
        const onStatus = (status) => {
          if (status.channelJid === jid && status.id === sent.id) {
            clearTimeout(timer);
            ev.off("newsletter.status", onStatus);
            resolve(status.serverId);
          }
        };
        const timer = setTimeout(() => {
          ev.off("newsletter.status", onStatus);
          resolve(void 0);
        }, import_channelStatus.CHANNEL_STATUS_ECHO_TIMEOUT_MS);
        ev.on("newsletter.status", onStatus);
      });
      return { ...sent, newsletterStatusServerId };
    },
    newsletterReactStatus: (jid, serverId, reaction) => (0, import_channelStatus.reactChannelStatus)(jid, serverId, reaction, { query, generateMessageTag }),
    newsletterRevokeStatus: (jid, statusId) => (0, import_channelStatus.revokeChannelStatus)(jid, statusId, { query, generateMessageTag }),
    newsletterFetchStatus: (jid, options) => (0, import_channelStatus.fetchChannelStatuses)(jid, options, { query, generateMessageTag }),
    newsletterFetchStatusResponses: (jid, serverId, options) => (0, import_channelStatus.fetchChannelStatusResponses)(jid, serverId, options, { query, generateMessageTag }),
    newsletterSendStatusViewReceipt: (jid, receiptStanzaId, sortId) => (0, import_channelStatus.sendChannelStatusViewReceipt)(jid, receiptStanzaId, sortId, { sendNode }),
    newsletterScheduleChannelPost: (jid, content, publishAtMs, options = {}) => (0, import_channelSchedule.scheduleChannelPost)(jid, content, publishAtMs, {
      sendNode,
      waUploadToServer,
      userJid: authState.creds.me?.id
    }, options),
    newsletterRescheduleChannelPost: (jid, clientId, content, publishAtMs, options = {}) => (0, import_channelSchedule.rescheduleChannelPost)(jid, clientId, content, publishAtMs, {
      sendNode,
      waUploadToServer,
      userJid: authState.creds.me?.id,
      query,
      generateMessageTag
    }, options),
    newsletterSendChannelPostNow: (jid, clientId, content, options = {}) => (0, import_channelSchedule.sendChannelPostNow)(jid, clientId, content, {
      sendNode,
      waUploadToServer,
      userJid: authState.creds.me?.id,
      query,
      generateMessageTag
    }, options),
    newsletterCancelChannelPost: (jid, clientId) => (0, import_channelSchedule.cancelChannelPost)(jid, clientId, { query, generateMessageTag }),
    newsletterFetchChannelScheduledPosts: (jid, options) => (0, import_channelSchedule.fetchChannelScheduledPosts)(jid, options, { query, generateMessageTag }),
    newsletterDirectorySearch: (searchText, options = {}) => (0, import_newsletterDirectory.newsletterDirectorySearch)(searchText, options, { query, generateMessageTag }),
    newsletterDirectoryList: (options = {}) => (0, import_newsletterDirectory.newsletterDirectoryList)(options, { query, generateMessageTag }),
    pinMessage,
    unpinMessage,
    sendPersonalStatus,
    sendCloseFriendsStatus,
    markStatusViewed,
    reactToStatus,
    sendGroupHistory: (jid, receivers, messages, options = {}) => (0, import_groupHistory.sendGroupHistory)(jid, receivers, messages, {
      relayMessage,
      waUploadToServer,
      userJid: authState.creds.me?.id,
      logger
    }, options),
    checkUsername: (username, includeSuggestions = true, sessionId) => (0, import_username.checkUsername)(username, usernameDeps, includeSuggestions, sessionId),
    checkUsernameMulti: (usernames) => (0, import_username.checkUsernameMulti)(usernames, usernameDeps),
    setUsername: (username, options = {}) => (0, import_username.setUsername)(username, usernameDeps, options),
    deleteUsername: () => (0, import_username.deleteUsername)(usernameDeps),
    getMyUsername: () => (0, import_username.getMyUsername)(usernameDeps),
    getUsernameRecommendations: (source = null) => (0, import_username.getUsernameRecommendations)(usernameDeps, source),
    setUsernamePin: (pin) => (0, import_username.setUsernamePin)(pin, usernameDeps),
    findUserByUsername: (username, pin) => (0, import_username.findUserByUsername)(username, usernameDeps, pin),
    fetchContactUsernames: (...jids) => (0, import_username.fetchContactUsernames)(jids, usernameDeps),
    setUsernameQueryIds: (ids) => (0, import_username.setUsernameQueryIds)(ids),
    USERNAME_QUERY_IDS: import_username.USERNAME_QUERY_IDS,
    USERNAME_CHECK_RESULT: import_username.USERNAME_CHECK_RESULT,
    USERNAME_SOURCE: import_username.USERNAME_SOURCE,
    reportSpam: reportSpamSocket,
    reportContact: (jid, messages, options = {}) => (0, import_report.reportContact)(jid, messages, reportDeps, options),
    reportGroup: (jid, messages, options = {}) => (0, import_report.reportGroup)(jid, messages, reportDeps, options),
    reportStatus: (jid, messages, options = {}) => (0, import_report.reportStatus)(jid, messages, reportDeps, options),
    reportNewsletter: (jid, messages, options = {}) => (0, import_report.reportNewsletter)(jid, messages, reportDeps, options),
    reportChannelStatus: (jid, messages, options = {}) => (0, import_report.reportChannelStatus)(jid, messages, reportDeps, options),
    reportEvent: (jid, messages, options = {}) => (0, import_report.reportEvent)(jid, messages, reportDeps, options),
    reportAndBlock: (jid, messages, options = {}) => (0, import_report.reportAndBlock)(jid, messages, reportDeps, options),
    SPAM_FLOWS: import_Report.SPAM_FLOWS,
    SPAM_REPORT_REASONS: import_Report.SPAM_REPORT_REASONS,
    getPNForLID: (lid) => signalRepository.lidMapping.getPNForLID(lid),
    getPNsForLIDs: (lids) => signalRepository.lidMapping.getPNsForLIDs(lids),
    getLIDForPN: (pn) => signalRepository.lidMapping.getLIDForPN(pn),
    getLIDsForPNs: (pns) => signalRepository.lidMapping.getLIDsForPNs(pns),
    sendStickerPack: (jid, pack) => (0, import_stickerPack.sendStickerPack)(jid, pack, stickerPackDeps),
    requestPayment: (jid, options) => (0, import_payment.requestPayment)(jid, options, paymentDeps),
    sendPayment: (jid, options) => (0, import_payment.sendPayment)(jid, options, paymentDeps),
    declinePaymentRequest: (jid, key) => (0, import_payment.declinePaymentRequest)(jid, key, paymentDeps),
    cancelPaymentRequest: (jid, key) => (0, import_payment.cancelPaymentRequest)(jid, key, paymentDeps),
    sendPaymentInvite: (jid, options = {}) => (0, import_payment.sendPaymentInvite)(jid, options, paymentDeps),
    deleteMessage,
    sendReceipt,
    sendReceipts,
    readMessages,
    refreshMediaConn,
    // Function (not getter) so the spread in chats.ts preserves the live closure binding.
    getMediaHost: () => mediaHost,
    waUploadToServer,
    fetchPrivacySettings,
    sendPeerDataOperationMessage,
    sendPeerMessage,
    requestAppStateSyncKey,
    createParticipantNodes,
    getUSyncDevices,
    messageRetryManager,
    updateMemberLabel,
    updateMediaMessage: async (message) => {
      const content = (0, import_Utils.assertMediaContent)(message.message);
      const mediaKey = content.mediaKey;
      const meId = authState.creds.me.id;
      const node = (0, import_Utils.encryptMediaRetryRequest)(message.key, mediaKey, meId);
      let error = void 0;
      await Promise.all([
        sendNode(node),
        waitForMsgMediaUpdate(async (update) => {
          const result = update.find((c) => c.key.id === message.key.id);
          if (result) {
            if (result.error) {
              error = result.error;
            } else {
              try {
                const media = (0, import_Utils.decryptMediaRetryData)(result.media, mediaKey, result.key.id);
                if (media.result !== import_WAProto.proto.MediaRetryNotification.ResultType.SUCCESS) {
                  const resultStr = import_WAProto.proto.MediaRetryNotification.ResultType[media.result];
                  throw new import_boom.Boom(`Media re-upload failed by device (${resultStr})`, {
                    data: media,
                    statusCode: (0, import_Utils.getStatusCodeForMediaRetry)(media.result) || 404
                  });
                }
                content.directPath = media.directPath;
                content.url = (0, import_Utils.getUrlFromDirectPath)(content.directPath, mediaHost);
                logger.debug({ directPath: media.directPath, key: result.key }, "media update successful");
              } catch (err) {
                error = err;
              }
            }
            return true;
          }
        })
      ]);
      if (error) {
        throw error;
      }
      ev.emit("messages.update", [{ key: message.key, update: { message: message.message } }]);
      return message;
    },
    sendMessage,
    sendPollVote,
    newsletterSendPollVote: (jid, parentServerId, options) => (0, import_channelPollVote.newsletterSendPollVote)(jid, parentServerId, options, { query, generateMessageTag })
  };
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  buildRetryResendAddressing,
  buildStatusViewKey,
  closeFriendsStatusContent,
  isOwnDeviceJid,
  makeMessagesSocket
});

