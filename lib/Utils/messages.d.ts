import { type Transform } from 'stream';
import { proto } from '../../WAProto/index.js';
import type { AnyMediaMessageContent, AnyMessageContent, DownloadableMessage, MessageContentGenerationOptions, MessageGenerationOptions, MessageGenerationOptionsFromContent, MessageUserReceipt, NativeFlowButton, WAMessage, WAMessageContent, WAMessageKey } from '../Types/index.js';
import type { ILogger } from './logger.js';
import { type MediaDownloadOptions } from './messages-media.js';
type ExtractByKey<T, K extends PropertyKey> = T extends Record<K, any> ? T : never;
/**
 * Uses a regex to test whether the string contains a URL, and returns the URL if it does.
 * @param text eg. hello https://google.com
 * @returns the URL, eg. https://google.com
 */
export declare const extractUrlFromText: (text: string) => string | undefined;
export declare const generateLinkPreviewIfRequired: (text: string, getUrlInfo: MessageGenerationOptions["getUrlInfo"], logger: MessageGenerationOptions["logger"]) => Promise<import("../Types/index.js").WAUrlInfo | undefined>;
export declare const prepareWAMessageMedia: (message: AnyMediaMessageContent, options: MessageContentGenerationOptions) => Promise<proto.Message>;
export declare const prepareDisappearingMessageSettingContent: (ephemeralExpiration?: number) => proto.Message;
/**
 * Generate forwarded message content like WA does
 * @param message the message to forward
 * @param options.forceForward will show the message as forwarded even if it is from you
 */
export declare const generateForwardMessageContent: (message: WAMessage, forceForward?: boolean) => proto.IMessage;
export declare const hasNonNullishProperty: <K extends PropertyKey>(message: AnyMessageContent, key: K) => message is ExtractByKey<AnyMessageContent, K>;
/**
 * Build the native-flow button array for an interactiveMessage.
 *
 * Each entry of `nativeFlow` is either a shorthand button ({ id }, { copy },
 * { url }, { call }, { sections }) or an already-shaped native-flow row
 * which is passed through untouched.
 *
 * Optional top-level extras:
 * - offerText (+ offerUrl, offerCode, offerExpiration) -> limited_time_offer
 * - optionText (+ optionTitle) -> bottom_sheet
 */
export declare const prepareNativeFlowButtons: (message: {
    nativeFlow: NativeFlowButton[] | {
        buttons: NativeFlowButton[];
    };
    offerText?: string;
    offerUrl?: string;
    offerCode?: string;
    offerExpiration?: number;
    optionText?: string;
    optionTitle?: string;
}) => proto.Message.InteractiveMessage.INativeFlowMessage;
/** Media types that are valid at the top of an interactiveMessage header. */
export declare const hasValidInteractiveHeader: (message: WAMessageContent) => boolean;
/**
 * Determines whether a message needs a biz binary node on the outgoing stanza.
 * Interactive shapes (buttons/list/template/native-flow) are rejected or
 * rendered stripped without it.
 */
export declare const shouldIncludeBizBinaryNode: (message: WAMessageContent) => boolean;
export declare const generateWAMessageContent: (message: AnyMessageContent, options: MessageContentGenerationOptions) => Promise<proto.Message>;
export declare const generateWAMessageFromContent: (jid: string, message: WAMessageContent, options: MessageGenerationOptionsFromContent) => WAMessage;
export declare const generateWAMessage: (jid: string, content: AnyMessageContent, options: MessageGenerationOptions) => Promise<WAMessage>;
/** Get the key to access the true type of content */
export declare const getContentType: (content: proto.IMessage | undefined) => keyof proto.IMessage | undefined;
/**
 * Normalizes ephemeral, view once messages to regular message content
 * Eg. image messages in ephemeral messages, in view once messages etc.
 * @param content
 * @returns
 */
export declare const normalizeMessageContent: (content: WAMessageContent | null | undefined) => WAMessageContent | undefined;
/**
 * Whether the outgoing content is view once media (image, video, round video or audio).
 * WA Web tags these sends with a `<meta view_once="true"/>` stanza node.
 * Looks through a disappearing message wrapper. View once wrappers around
 * anything else (e.g. buttons wrapped so they render) don't count.
 */
export declare const isViewOnceMessage: (content: WAMessageContent | null | undefined) => boolean;
/**
 * Media kinds a view once message can carry. `ptv` is a round video; it
 * decrypts with the video keys, like `video`.
 */
export type ViewOnceMediaType = 'image' | 'video' | 'audio' | 'document' | 'ptv';
export type ExtractedViewOnceMedia = {
    /** the inner media message (imageMessage / videoMessage / ...) */
    media: DownloadableMessage & Record<string, any>;
    /** media kind, for the download path */
    mediaType: ViewOnceMediaType;
    /** true when the content arrived inside a view once wrapper, or the inner media itself carries the viewOnce flag */
    isViewOnce: boolean;
};
/**
 * Unwrap a message down to view once media, if it carries any.
 *
 * Peels disappearing-message wrappers and view once wrappers (V1, V2 and
 * V2Extension, nested up to 5 deep) plus documentWithCaptionMessage, then
 * returns the inner media message. Unlike `isViewOnceMessage` — which only
 * looks one disappearing layer deep and only counts image/video/round-video/
 * audio, because it drives the `<meta view_once>` tag on sends — this also
 * counts document view once, and a bare media message carrying the `viewOnce`
 * flag itself (e.g. a copy restored from a store, where the wrapper was
 * already stripped).
 *
 * Returns undefined when the content holds no media at all.
 */
export declare const extractViewOnceMedia: (content: WAMessageContent | null | undefined) => ExtractedViewOnceMedia | undefined;
/**
 * Extract the true message content from a message
 * Eg. extracts the inner message from a disappearing message/view once message
 */
export declare const extractMessageContent: (content: WAMessageContent | undefined | null) => WAMessageContent | undefined;
/**
 * Returns the device predicted by message ID
 */
export declare const getDevice: (id: string) => "web" | "unknown" | "android" | "ios" | "desktop";
/** Upserts a receipt in the message */
export declare const updateMessageWithReceipt: (msg: Pick<WAMessage, "userReceipt">, receipt: MessageUserReceipt) => void;
/** Update the message with a new reaction */
export declare const updateMessageWithReaction: (msg: Pick<WAMessage, "reactions">, reaction: proto.IReaction) => void;
/** Update the message with a new poll update */
export declare const updateMessageWithPollUpdate: (msg: Pick<WAMessage, "pollUpdates">, update: proto.IPollUpdate) => void;
/** Update the message with a new event response */
export declare const updateMessageWithEventResponse: (msg: Pick<WAMessage, "eventResponses">, update: proto.IEventResponse) => void;
type VoteAggregation = {
    name: string;
    voters: string[];
};
/**
 * Aggregates all poll updates in a poll.
 * @param msg the poll creation message
 * @param meId your jid
 * @returns A list of options & their voters
 */
export declare function getAggregateVotesInPollMessage({ message, pollUpdates }: Pick<WAMessage, 'pollUpdates' | 'message'>, meId?: string): VoteAggregation[];
type ResponseAggregation = {
    response: string;
    responders: string[];
};
/**
 * Aggregates all event responses in an event message.
 * @param msg the event creation message
 * @param meId your jid
 * @returns A list of response types & their responders
 */
export declare function getAggregateResponsesInEventMessage({ eventResponses }: Pick<WAMessage, 'eventResponses'>, meId?: string): ResponseAggregation[];
/** Given a list of message keys, aggregates them by chat & sender. Useful for sending read receipts in bulk */
export declare const aggregateMessageKeysNotFromMe: (keys: WAMessageKey[]) => {
    jid: string;
    participant: string | undefined;
    messageIds: string[];
}[];
type DownloadMediaMessageContext = {
    reuploadRequest: (msg: WAMessage) => Promise<WAMessage>;
    logger: ILogger;
};
/**
 * Downloads the given message. Throws an error if it's not a media message
 */
export declare const downloadMediaMessage: <Type extends "buffer" | "stream">(message: WAMessage, type: Type, options: MediaDownloadOptions, ctx?: DownloadMediaMessageContext) => Promise<Type extends "buffer" ? Buffer<ArrayBufferLike> : Transform>;
/**
 * Download a view once photo/video/voice note/document/round video.
 *
 * This is the one-call path bots need for view once recovery: it unwraps the
 * message, checks it really is view once media, and downloads it. It closes
 * two gaps over `downloadMediaMessage` alone:
 *
 * - a view once that arrived with a media key but no URL/directPath (the
 *   sender's device has not served the file yet) is re-requested first via
 *   `ctx.reuploadRequest` — `downloadMediaMessage` throws before it can
 *   reupload when there is no URL at all, so without this the media is
 *   unrecoverable even though the sender could still serve it.
 * - the view once check itself: `isViewOnceMessage` is the send-path check
 *   (one disappearing layer, no documents), so recovery uses the wider
 *   `extractViewOnceMedia` instead.
 *
 * Throws a Boom (400) when the message is not view once media, or when it
 * has no download URL and no `reuploadRequest` was supplied to ask the
 * sender's device to re-serve it. Expired links are still handled by
 * `downloadMediaMessage` itself, which reuploads and retries.
 */
export declare const downloadViewOnceMessage: <Type extends "buffer" | "stream">(message: WAMessage, type: Type, options: MediaDownloadOptions, ctx?: DownloadMediaMessageContext) => Promise<Type extends "buffer" ? Buffer<ArrayBufferLike> : Transform>;
/** Checks whether the given message is a media message; if it is returns the inner content */
export declare const assertMediaContent: (content: proto.IMessage | null | undefined) => proto.Message.IDocumentMessage | proto.Message.IImageMessage | proto.Message.IVideoMessage | proto.Message.IAudioMessage | proto.Message.IStickerMessage;
export {};
//# sourceMappingURL=messages.d.ts.map