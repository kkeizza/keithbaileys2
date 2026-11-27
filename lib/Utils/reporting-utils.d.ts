import { proto } from '../../WAProto/index.js';
import type { WAMessageContent, WAMessageKey } from '../Types/index.js';
import type { BinaryNode } from '../WABinary/index.js';
export type ReportingField = {
    f: number;
    m?: boolean;
    s?: ReportingField[];
};
export declare const shouldIncludeReportingToken: (message: proto.IMessage) => boolean;
/**
 * Whitelisted-field bytes of an encoded message, for the `<raw>` child of a
 * spam-report IQ. These are the same bytes the reporting token is an HMAC
 * over, so the server can verify the reported content genuinely came from
 * the alleged sender. Returns null when the message has no reportable fields.
 */
export declare const extractReportingTokenContentForMessage: (msgProtobuf: Buffer) => Buffer | null;
export declare const getMessageReportingToken: (msgProtobuf: Buffer, message: WAMessageContent, key: WAMessageKey) => Promise<BinaryNode | null>;
//# sourceMappingURL=reporting-utils.d.ts.map