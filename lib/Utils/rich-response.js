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
var rich_response_exports = {};
__export(rich_response_exports, {
  markdownToAIRichResponse: () => markdownToAIRichResponse,
  parseMarkdownTables: () => parseMarkdownTables
});
module.exports = __toCommonJS(rich_response_exports);
const splitRow = (line) => {
  let value = line.trim();
  if (value.startsWith("|"))
    value = value.slice(1);
  if (value.endsWith("|") && !value.endsWith("\\|"))
    value = value.slice(0, -1);
  const cells = [];
  let cell = "";
  let escaped = false;
  for (const character of value) {
    if (escaped) {
      cell += character;
      escaped = false;
    } else if (character === "\\") {
      escaped = true;
    } else if (character === "|") {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += character;
    }
  }
  if (escaped)
    cell += "\\";
  cells.push(cell.trim());
  return cells;
};
const isSeparatorRow = (line) => {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
};
const parseMarkdownTables = (markdown, options = {}) => {
  if (typeof markdown !== "string" || !markdown.trim()) {
    throw new TypeError("markdown must be a non-empty string");
  }
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const submessages = [];
  let prose = [];
  let tableCount = 0;
  const flushProse = () => {
    const messageText = prose.join("\n").trim();
    if (messageText)
      submessages.push({ messageType: 2, messageText });
    prose = [];
  };
  for (let index = 0; index < lines.length; ) {
    const header = lines[index];
    const separator = lines[index + 1];
    if (header.includes("|") && separator !== void 0 && isSeparatorRow(separator)) {
      flushProse();
      const rows = [
        { items: splitRow(header), isHeading: true }
      ];
      index += 2;
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        rows.push({ items: splitRow(lines[index]), isHeading: false });
        index += 1;
      }
      const width = rows[0].items.length;
      if (width < 2 || rows.some((row) => row.items.length !== width)) {
        throw new Error("Markdown table rows must contain the same number of columns");
      }
      submessages.push({
        messageType: 4,
        tableMetadata: {
          title: tableCount === 0 ? options.title : void 0,
          rows
        }
      });
      tableCount += 1;
      continue;
    }
    prose.push(header);
    index += 1;
  }
  flushProse();
  return submessages;
};
const markdownToAIRichResponse = (markdown, options = {}) => ({
  messageType: 1,
  submessages: parseMarkdownTables(markdown, options),
  contextInfo: {
    forwardingScore: 1,
    isForwarded: true,
    forwardedAiBotMessageInfo: { botJid: "867051314767696@bot" },
    forwardOrigin: 4
  }
});
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  markdownToAIRichResponse,
  parseMarkdownTables
});
