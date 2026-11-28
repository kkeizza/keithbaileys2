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
var newsletterDirectory_exports = {};
__export(newsletterDirectory_exports, {
  NEWSLETTER_DIRECTORY_CATEGORIES: () => NEWSLETTER_DIRECTORY_CATEGORIES,
  NEWSLETTER_DIRECTORY_DATA_PATHS: () => NEWSLETTER_DIRECTORY_DATA_PATHS,
  NEWSLETTER_DIRECTORY_DEFAULT_LIMIT: () => NEWSLETTER_DIRECTORY_DEFAULT_LIMIT,
  NEWSLETTER_DIRECTORY_DEFAULT_VIEW: () => NEWSLETTER_DIRECTORY_DEFAULT_VIEW,
  NEWSLETTER_DIRECTORY_QUERY_IDS: () => NEWSLETTER_DIRECTORY_QUERY_IDS,
  NEWSLETTER_DIRECTORY_VIEWS: () => NEWSLETTER_DIRECTORY_VIEWS,
  newsletterDirectoryList: () => newsletterDirectoryList,
  newsletterDirectorySearch: () => newsletterDirectorySearch,
  parseNewsletterDirectoryEntry: () => parseNewsletterDirectoryEntry,
  parseNewsletterDirectoryResult: () => parseNewsletterDirectoryResult,
  setNewsletterDirectoryQueryIds: () => setNewsletterDirectoryQueryIds
});
module.exports = __toCommonJS(newsletterDirectory_exports);
var import_boom = require("@hapi/boom");
var import_mex = require("./mex.js");
const NEWSLETTER_DIRECTORY_CATEGORIES = [
  "BUSINESS",
  "ENTERTAINMENT",
  "LIFESTYLE",
  "NEWS",
  "ORGANIZATIONS",
  "PEOPLE",
  "SPORTS",
  "SPECIAL_EVENTS",
  "SPECIAL_EVENTS_2",
  "SPECIAL_EVENTS_3",
  "SPECIAL_EVENTS_4",
  "SPECIAL_EVENTS_5",
  "EXPLORE"
];
const NEWSLETTER_DIRECTORY_VIEWS = ["FEATURED", "NEW", "POPULAR", "RECOMMENDED", "TRENDING"];
const NEWSLETTER_DIRECTORY_QUERY_IDS = {
  SEARCH: "27887355094203575",
  LIST: "27480627564903390"
};
const NEWSLETTER_DIRECTORY_DATA_PATHS = {
  SEARCH: "xwa2_newsletters_directory_search",
  LIST: "xwa2_newsletters_directory_list"
};
const NEWSLETTER_DIRECTORY_DEFAULT_LIMIT = 50;
const NEWSLETTER_DIRECTORY_DEFAULT_VIEW = "FEATURED";
const setNewsletterDirectoryQueryIds = (ids) => {
  Object.assign(NEWSLETTER_DIRECTORY_QUERY_IDS, ids);
  return NEWSLETTER_DIRECTORY_QUERY_IDS;
};
const mexQuery = (variables, queryId, dataPath, deps) => (0, import_mex.executeWMexQuery)(variables, queryId, dataPath, deps.query, deps.generateMessageTag);
const asInt = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value !== "") {
    const parsed = parseInt(value, 10);
    return Number.isNaN(parsed) ? void 0 : parsed;
  }
  return void 0;
};
const asText = (value) => typeof value?.text === "string" ? value.text : void 0;
const asString = (value) => typeof value === "string" ? value : void 0;
const directoryFetchFlags = (fetchStatusMetadata) => ({
  fetch_state: false,
  fetch_creation_time: true,
  fetch_name: true,
  fetch_image: false,
  fetch_preview: true,
  fetch_description: false,
  fetch_invite: true,
  fetch_handle: false,
  fetch_followers_count: true,
  fetch_verification: true,
  fetch_viewer_metadata: false,
  fetch_settings: false,
  fetch_wamo_sub: false,
  fetch_status_metadata: fetchStatusMetadata,
  fetch_refresh_after_interval: fetchStatusMetadata,
  fetch_pinned_messages: false
});
const assertValidLimit = (limit) => {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new import_boom.Boom("newsletter directory limit must be a positive integer", { statusCode: 400 });
  }
};
const assertValidCategory = (category) => {
  if (category !== void 0 && !NEWSLETTER_DIRECTORY_CATEGORIES.includes(category)) {
    throw new import_boom.Boom(`unknown newsletter directory category: ${category}`, { statusCode: 400 });
  }
};
const assertValidView = (view) => {
  if (view !== void 0 && !NEWSLETTER_DIRECTORY_VIEWS.includes(view)) {
    throw new import_boom.Boom(`unknown newsletter directory view: ${view}`, { statusCode: 400 });
  }
};
const parseNewsletterDirectoryEntry = (raw) => {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const entry = raw;
  if (typeof entry.id !== "string" || !entry.id) {
    return null;
  }
  const thread = entry.thread_metadata ?? {};
  const viewer = entry.viewer_metadata ?? {};
  const status = entry.status_metadata ?? {};
  return {
    id: entry.id,
    name: asText(thread.name),
    description: asText(thread.description),
    handle: asString(thread.handle),
    invite: asString(thread.invite),
    followersCount: asInt(thread.followers_count),
    creationTime: asInt(thread.creation_time),
    verification: asString(thread.verification),
    picture: thread.picture ? {
      id: asString(thread.picture.id),
      directPath: asString(thread.picture.direct_path),
      url: asString(thread.picture.url)
    } : void 0,
    preview: thread.preview ? {
      id: asString(thread.preview.id),
      directPath: asString(thread.preview.direct_path)
    } : void 0,
    viewerRole: asString(viewer.role),
    state: asString(entry.state?.type),
    refreshAfterIntervalSec: asInt(entry.refresh_after_interval_sec),
    lastStatusSentTime: asInt(status.last_status_sent_time),
    lastStatusServerId: asString(status.last_status_server_id)
  };
};
const parseNewsletterDirectoryResult = (raw) => {
  const data = typeof raw === "object" && raw !== null ? raw : {};
  const entries = Array.isArray(data.result) ? data.result.map(parseNewsletterDirectoryEntry).filter((entry) => entry !== null) : [];
  const verticals = Array.isArray(data.vertical_metadata) ? data.vertical_metadata.map((vertical) => {
    if (typeof vertical !== "object" || vertical === null) {
      return null;
    }
    const rawVertical = vertical;
    if (typeof rawVertical.vertical !== "string" || !rawVertical.vertical) {
      return null;
    }
    return {
      vertical: rawVertical.vertical,
      title: asString(rawVertical.vertical_title),
      newsletterIds: Array.isArray(rawVertical.newsletter_ids) ? rawVertical.newsletter_ids.filter((id) => typeof id === "string") : []
    };
  }).filter((vertical) => vertical !== null) : [];
  return {
    entries,
    endCursor: asString(data.page_info?.endCursor),
    verticals
  };
};
const newsletterDirectorySearch = async (query, options = {}, deps) => {
  if (typeof query !== "string" || query.trim() === "") {
    throw new import_boom.Boom("newsletterDirectorySearch requires a non-empty query", { statusCode: 400 });
  }
  assertValidCategory(options.category);
  const limit = options.limit ?? NEWSLETTER_DIRECTORY_DEFAULT_LIMIT;
  assertValidLimit(limit);
  const variables = {
    input: {
      search_text: query,
      categories: options.category ? [options.category] : null,
      limit,
      start_cursor: options.startCursor ?? null
    },
    ...directoryFetchFlags(options.fetchStatusMetadata ?? false)
  };
  const raw = await mexQuery(variables, NEWSLETTER_DIRECTORY_QUERY_IDS.SEARCH, NEWSLETTER_DIRECTORY_DATA_PATHS.SEARCH, deps);
  return parseNewsletterDirectoryResult(raw);
};
const newsletterDirectoryList = async (options = {}, deps) => {
  assertValidView(options.view);
  assertValidCategory(options.category);
  const limit = options.limit ?? NEWSLETTER_DIRECTORY_DEFAULT_LIMIT;
  assertValidLimit(limit);
  const variables = {
    input: {
      filters: {
        categories: options.category ? [options.category] : null,
        country_codes: options.countryCode ? [options.countryCode] : null
      },
      limit,
      start_cursor: options.startCursor ?? null,
      use_personalization: options.usePersonalization ?? true,
      view: options.view ?? NEWSLETTER_DIRECTORY_DEFAULT_VIEW
    },
    ...directoryFetchFlags(options.fetchStatusMetadata ?? false)
  };
  const raw = await mexQuery(variables, NEWSLETTER_DIRECTORY_QUERY_IDS.LIST, NEWSLETTER_DIRECTORY_DATA_PATHS.LIST, deps);
  return parseNewsletterDirectoryResult(raw);
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  NEWSLETTER_DIRECTORY_CATEGORIES,
  NEWSLETTER_DIRECTORY_DATA_PATHS,
  NEWSLETTER_DIRECTORY_DEFAULT_LIMIT,
  NEWSLETTER_DIRECTORY_DEFAULT_VIEW,
  NEWSLETTER_DIRECTORY_QUERY_IDS,
  NEWSLETTER_DIRECTORY_VIEWS,
  newsletterDirectoryList,
  newsletterDirectorySearch,
  parseNewsletterDirectoryEntry,
  parseNewsletterDirectoryResult,
  setNewsletterDirectoryQueryIds
});
