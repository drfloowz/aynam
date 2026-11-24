/** Extension parçaları arasındaki mesaj protokolü. */
export type AynamMessage = { type: 'ping' } | { type: 'open-tryon'; imageUrl: string };

export type AynamResponse = { ok: true } | { ok: false; error: string };

export const CONTENT_SCRIPT_ID = 'aynam-content';
/** registerContentScripts için (extension köküne göre). */
export const CONTENT_SCRIPT_FILE = 'content-scripts/content.js';
/** executeScript için WXT'nin tiplediği public yol. */
export const CONTENT_SCRIPT_PUBLIC_PATH = '/content-scripts/content.js' as const;
export const ALL_SITES = { origins: ['<all_urls>'] };
