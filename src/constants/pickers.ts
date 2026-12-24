/**
 * Shared limits for the async pickers (FE-05).
 *
 * The pickers search on the server as you type and page results in, so no
 * screen needs to download a whole list up front. These values are kept here
 * rather than inline so every picker behaves the same way.
 */

/** Wait this long after the last key press before searching. */
export const PICKER_DEBOUNCE_MS = 300;

/**
 * Search only once the term reaches this many characters. An empty box is
 * still searchable: it shows the unfiltered first page, so clearing the input
 * brings the default list back instead of freezing the last results.
 */
export const PICKER_MIN_CHARS = 2;

/**
 * Records per request. FE-05 caps every list call at 100; the pickers ask for
 * less so the first page paints quickly and scrolling fetches the rest.
 */
export const PICKER_PAGE_SIZE = 20;

/**
 * The hard ceiling FE-05 puts on any single list call. Nothing in the app may
 * request more records than this in one request.
 */
export const MAX_LIST_LIMIT = 100;

/**
 * Whether a (debounced) term should be sent to the server: either empty (the
 * default, unfiltered page) or long enough to be worth a request.
 */
export function isPickerSearchable(term: string): boolean {
  const trimmed = term.trim();
  return trimmed.length === 0 || trimmed.length >= PICKER_MIN_CHARS;
}

/**
 * The term to send for a (debounced) input value: the trimmed term once it is
 * long enough, otherwise an empty string (the default, unfiltered page).
 */
export function pickerTermFor(term: string): string {
  const trimmed = term.trim();
  return trimmed.length >= PICKER_MIN_CHARS ? trimmed : "";
}
