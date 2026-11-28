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
var username_exports = {};
__export(username_exports, {
  USERNAME_CHECK_RESULT: () => USERNAME_CHECK_RESULT,
  USERNAME_QUERY_IDS: () => USERNAME_QUERY_IDS,
  USERNAME_SOURCE: () => USERNAME_SOURCE,
  checkUsername: () => checkUsername,
  checkUsernameMulti: () => checkUsernameMulti,
  deleteUsername: () => deleteUsername,
  fetchContactUsernames: () => fetchContactUsernames,
  findUserByUsername: () => findUserByUsername,
  getMyUsername: () => getMyUsername,
  getUsernameRecommendations: () => getUsernameRecommendations,
  setUsername: () => setUsername,
  setUsernamePin: () => setUsernamePin,
  setUsernameQueryIds: () => setUsernameQueryIds
});
module.exports = __toCommonJS(username_exports);
var import_crypto = require("crypto");
var import_WAUSync = require("../WAUSync/index.js");
var import_mex = require("./mex.js");
const USERNAME_QUERY_IDS = {
  CHECK: "26124072630599518",
  CHECK_MULTI: "27134626522840286",
  SET: "27108705368767936",
  GET: "32618050064506055",
  GET_RECOMMENDATIONS: "26077456248616957",
  PIN_SET: "25529696019976770"
};
const USERNAME_CHECK_RESULT = {
  SUCCESS: "SUCCESS",
  INVALID: "INVALID"
};
const USERNAME_SOURCE = {
  FB: "FB",
  IG: "IG",
  USER_INPUT: "USER_INPUT",
  SUGGESTION: "SUGGESTION"
};
const mexQuery = (variables, queryId, dataPath, deps) => (0, import_mex.executeWMexQuery)(variables, queryId, dataPath, deps.query, deps.generateMessageTag);
const setUsernameQueryIds = (ids) => {
  Object.assign(USERNAME_QUERY_IDS, ids);
  return USERNAME_QUERY_IDS;
};
const checkUsername = async (username, deps, includeSuggestions = true, sessionId) => {
  const session_id = sessionId || (0, import_crypto.randomUUID)();
  const data = await mexQuery({
    username,
    include_suggestions: includeSuggestions,
    session_id,
    source: USERNAME_SOURCE.USER_INPUT
  }, USERNAME_QUERY_IDS.CHECK, "xwa2_username_check", deps);
  if (data?.result === USERNAME_CHECK_RESULT.SUCCESS) {
    return { available: true, username, session_id };
  }
  return {
    available: false,
    username,
    session_id,
    suggestions: data?.suggestions ?? [],
    rejectionReasons: data?.rejection_reasons ?? [],
    suggestionsEligible: data?.suggestions_eligible ?? true
  };
};
const checkUsernameMulti = async (usernames, deps) => mexQuery({ usernames }, USERNAME_QUERY_IDS.CHECK_MULTI, "xwa2_username_check_multi", deps);
const setUsername = async (username, deps, options = {}) => {
  const { source = USERNAME_SOURCE.USER_INPUT, sessionId, pin } = options;
  const session_id = sessionId || (0, import_crypto.randomUUID)();
  const variables = {
    username,
    reserved: true,
    source,
    session_id,
    ...pin ? { pin } : {}
  };
  return mexQuery(variables, USERNAME_QUERY_IDS.SET, "xwa2_username_set", deps);
};
const deleteUsername = async (deps) => mexQuery({ username: null }, USERNAME_QUERY_IDS.SET, "xwa2_username_delete", deps);
const getMyUsername = async (deps) => {
  const data = await mexQuery({}, USERNAME_QUERY_IDS.GET, "xwa2_username_get", deps);
  return data?.username ?? null;
};
const getUsernameRecommendations = async (deps, source = null) => {
  const variables = {};
  if (source) {
    variables.source = source;
  }
  return mexQuery(variables, USERNAME_QUERY_IDS.GET_RECOMMENDATIONS, "xwa2_username_get_recommendations", deps);
};
const setUsernamePin = async (pin, deps) => {
  const variables = pin !== null ? { pin } : {};
  return mexQuery(variables, USERNAME_QUERY_IDS.PIN_SET, "xwa2_username_pin_set", deps);
};
const findUserByUsername = async (username, deps, pin) => {
  const usyncQuery = new import_WAUSync.USyncQuery().withContactProtocol();
  const user = new import_WAUSync.USyncUser().withUsername(username);
  if (pin) {
    user.withUsernameKey(pin);
  }
  usyncQuery.withUser(user);
  const result = await deps.executeUSyncQuery(usyncQuery);
  if (!result?.list?.length) {
    return null;
  }
  const entry = result.list[0];
  return {
    jid: entry.id,
    contact: entry.contact ?? false
  };
};
const fetchContactUsernames = async (jids, deps) => {
  const usyncQuery = new import_WAUSync.USyncQuery().withUsernameProtocol();
  for (const jid of jids) {
    usyncQuery.withUser(new import_WAUSync.USyncUser().withId(jid));
  }
  const result = await deps.executeUSyncQuery(usyncQuery);
  return result?.list ?? [];
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  USERNAME_CHECK_RESULT,
  USERNAME_QUERY_IDS,
  USERNAME_SOURCE,
  checkUsername,
  checkUsernameMulti,
  deleteUsername,
  fetchContactUsernames,
  findUserByUsername,
  getMyUsername,
  getUsernameRecommendations,
  setUsername,
  setUsernamePin,
  setUsernameQueryIds
});
