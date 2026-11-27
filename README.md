# xspacesocket

![xspacesocket Baileys](https://cdn.jsdelivr.net/npm/xspacesocket/poster.webp)

`xspacesocket` is a Baileys fork maintained by **XCASPER SPACE**. It preserves the upstream API while adding polls and poll voting, channels, app-state controls, view-once recovery, native buttons, and more.
> **Migrating from `whiskeysockets/baileys`?** You do **not** need to rename your imports. npm uses the dependency key in your `package.json` as the import name, so change one line to the npm alias and your existing imports keep working unchanged:

```json
"@whiskeysockets/baileys": "npm:xspacesocket"
```

If your bot imports from `'baileys'`, use `"baileys": "npm:xspacesocket"` instead. Aliases only work for registry packages, not git dependencies.

- **npm:** https://www.npmjs.com/package/xspacesocket
- **Source:** https://gitlab.com/Casper-Tech-ke/baileys
- **Changelog:** [CHANGELOG.md](https://gitlab.com/Casper-Tech-ke/baileys/-/blob/main/CHANGELOG.md)
- **License:** [LICENSE](https://gitlab.com/Casper-Tech-ke/baileys/-/blob/main/LICENSE) (MIT)

## Installation

```bash
npm install xspacesocket
```

The package is ESM and requires Node.js 20 or newer.

New users import from `'xspacesocket'` (see Quick start). If you are migrating from `whiskeysockets/baileys`, use the npm alias in the note above instead. Your imports stay as they are.

### Install from GitLab

```json
"baileys": "git+https://gitlab.com/Casper-Tech-ke/baileys.git#main"
```

Or install it directly:

```bash
npm install git+https://gitlab.com/Casper-Tech-ke/baileys.git#main
```

Your imports stay as `'baileys'`, since the dependency key is the import name.

## Quick start

```js
import makeWASocket, { useMultiFileAuthState } from 'xspacesocket'

const { state, saveCreds } = await useMultiFileAuthState('auth_info')
const sock = makeWASocket({ auth: state })
sock.ev.on('creds.update', saveCreds)
```

## Features

- **Polls & poll voting** — quiz and timed polls, poll add-option, and `sendPollVote` by option name with the LID voter-id fix.
- **Channels** — channel status publishing and management, channel poll voting, scheduled posts, status responses, view receipts, and directory search; newsletter status send, react, revoke, and fetch.
- **App-state controls** — pin and unpin chats and messages (with pin safety for messages that do not exist), archive chats, personal and Close Friends statuses, status audience (contacts, allow list, deny list, Close Friends), all eight privacy settings, status viewing and reactions, and automatic sync-key resolve on fresh sessions.
- **View-once recovery** — V2 envelope, `downloadViewOnceMessage` and `extractViewOnceMedia`, with reupload-first when media has a key but no URL.
- **Native interactive buttons** — `cta_url`, `cta_copy`, `quick_reply`, `single_select`, and `cta_call`, with media headers and offer banners.
- **Contacts** — `addOrEditContact` and `removeContact` (WhatsApp contacts only, not the phone address book).
- **Member tag & sticker packs** — member tag text and `group-participants.update`, sticker pack publisher, cover, and hash.
- **Group status** — `sendGroupStatus` for text, image, video, audio, and sticker, with link previews on text statuses.
- **Group history** — `sendGroupHistory`, the E2EE history bundle for new members.
- **Native Markdown tables** — the `markdownTable` message property, `parseMarkdownTables`, and `markdownToAIRichResponse`.
- **Article cards** — `sendArticleCard` external-ad reply cards.
- **Enhanced sticker fields** — `isAiSticker`, `isAvatar`, `isLottie`, and `accessibilityLabel`.
- **Core WhatsApp Web** — the full upstream Baileys API: messages, groups, calls, presence, auth, and pairing codes.

## Native Markdown tables

Send an AI response containing Markdown pipe tables through `markdownTable`. WhatsApp renders each detected table with its native rich-table interface while preserving surrounding prose.

```js
const aiResponse = `Current plans:

| Plan | Storage | Price |
| --- | ---: | ---: |
| Basic | 10 GB | $5 |
| Pro | 100 GB | $15 |

Choose the plan that works for you.`

await sock.sendMessage(jid, {
	markdownTable: aiResponse,
	tableTitle: 'Plan comparison'
})
```

Supported behavior:

- Multiple tables in one response
- Text before, between, and after tables
- Native heading and data rows
- Escaped pipe characters (`\|`)
- Optional title for the first table
- Validation that every row has the same number of columns

The lower-level helpers are also exported:

```js
import { parseMarkdownTables, markdownToAIRichResponse } from 'xspacesocket'

const submessages = parseMarkdownTables(markdown, { title: 'Results' })
const richResponse = markdownToAIRichResponse(markdown, { title: 'Results' })
```

## Article cards

Send a WhatsApp external-ad reply card with `sock.sendArticleCard()`. The card metadata is encoded in `contextInfo.externalAdReply`.

```js
await sock.sendArticleCard(jid, {
	text: 'Learn more in these articles:',
	title: 'How to create and share a status',
	body: 'WhatsApp Help Center',
	url: 'https://faq.whatsapp.com/123456',
	thumbnailUrl: 'https://example.com/help-center.png',
	mediaType: 1,
	renderLargerThumbnail: true,
	showAdAttribution: true
})
```

`text`, `body`, and `thumbnailUrl` are optional. `mediaType` accepts the protobuf image (`1`) or video (`2`) value. WhatsApp controls the final card appearance and attribution label.

## Group status

`sendGroupStatus()` posts an update visible only inside a particular WhatsApp group. The group JID must end in `@g.us`.

```js
await sock.sendGroupStatus(groupJid, { text: 'Hello, group!' })

await sock.sendGroupStatus(groupJid, {
	image: imageBuffer,
	caption: 'New image'
})

await sock.sendGroupStatus(groupJid, {
	video: videoBuffer,
	caption: 'New video'
})

await sock.sendGroupStatus(groupJid, {
	audio: audioBuffer,
	mimetype: 'audio/ogg; codecs=opus',
	ptt: true
})

await sock.sendGroupStatus(groupJid, { sticker: stickerBuffer })
```

### `sock.sendGroupStatus(jid, content)`

| Parameter | Type | Description |
| --- | --- | --- |
| `jid` | `string` | Target group JID (`...@g.us`) |
| `content` | `AnyMessageContent` | Content accepted by `sock.sendMessage()` |

Returns a `Promise<WAMessage>` containing the sent message key.

## Enhanced sticker fields

The regular message API supports additional sticker properties represented by the current WhatsApp protobuf:

```js
await sock.sendMessage(jid, {
	sticker: webpBuffer,
	isAiSticker: true,
	isAvatar: false,
	isLottie: false,
	accessibilityLabel: 'AI-generated sticker'
})
```

These fields do not convert a WebP file into WhatsApp's signed premium `application/was` sticker format.

## Differences from upstream Baileys

- Adds `sock.sendGroupStatus()` for text and media group-status updates.
- Adds Markdown-to-native-table parsing through the `markdownTable` message property.
- Adds `sock.sendArticleCard()` for external-ad reply article cards.
- Adds polls and poll voting: quiz and timed polls, poll add-option, and `sendPollVote` with the LID voter-id fix.
- Adds channel status and polls, scheduled posts, status responses, view receipts, and directory search.
- Adds app-state controls: pin chats and messages, archive, personal and Close Friends status, privacy settings, and status audience.
- Adds view-once recovery with `downloadViewOnceMessage` and `extractViewOnceMedia`.
- Adds native interactive buttons (`cta_url`, `cta_copy`, `quick_reply`, `single_select`, `cta_call`).
- Adds contact controls (`addOrEditContact`, `removeContact`), member tag text, sticker pack fields, and `sendGroupHistory`.
- Exports `parseMarkdownTables()` and `markdownToAIRichResponse()`.
- Supports enhanced sticker protobuf fields.
- Fixes media stanza detection required by group-status messages.

All other standard Baileys APIs remain available.

## Changelog

See [CHANGELOG.md](https://gitlab.com/Casper-Tech-ke/baileys/-/blob/main/CHANGELOG.md) for the full version history.

## License

MIT. See [LICENSE](https://gitlab.com/Casper-Tech-ke/baileys/-/blob/main/LICENSE). The original Baileys copyright notice is preserved. Modifications by XCASPER SPACE are licensed under the same terms.
