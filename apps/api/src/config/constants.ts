/** Name of the session cookie (HttpOnly; the browser's JavaScript can never read it). */
export const SESSION_COOKIE_NAME = "mythoshelf_sid";

/** Header the web app must send on every authenticated state-changing request. */
export const CSRF_HEADER_NAME = "x-csrf-token";

/** lastSeenAt is refreshed at most this often, so a busy session is not one DB write per request. */
export const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;
