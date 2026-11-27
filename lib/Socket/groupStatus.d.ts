import { proto } from '../../WAProto/index.js';
import type { AnyMessageContent, WAMessage } from '../Types/index.js';
import type { MediaGenerationOptions, WAMediaUploadFunction } from '../Types/Message.js';
import type { SocketConfig } from '../Types/Socket.js';
import type { ILogger } from '../Utils/logger.js';
export type GroupStatusOptions = Pick<MediaGenerationOptions, 'backgroundColor' | 'font'>;
export type GroupStatusDeps = {
    relayMessage: (jid: string, message: proto.IMessage, opts: {
        messageId: string;
    }) => Promise<unknown>;
    waUploadToServer: WAMediaUploadFunction;
    userJid?: string;
    linkPreviewImageThumbnailWidth?: number;
    generateHighQualityLinkPreview?: boolean;
    httpRequestOptions?: SocketConfig['options'];
    logger?: ILogger;
};
/**
 * Post a "Group Status" update — a status/story visible only within a single
 * group (proto field: groupStatusMessageV2), distinct from the regular
 * status@broadcast story that goes to your contact list.
 *
 * Accepts the same content shapes as sendMessage: { text }, { image, caption },
 * { video, caption, gifPlayback }, { audio, ptt, mimetype }, { sticker }, etc.
 * Options support backgroundColor for text/voice statuses and font for text.
 */
export declare const sendGroupStatus: (jid: string, content: AnyMessageContent, deps: GroupStatusDeps, options?: GroupStatusOptions) => Promise<WAMessage>;
//# sourceMappingURL=groupStatus.d.ts.map