// The composer's limits (04-composer), the classic's numbers: the longest draft Send takes (MAX_COMPOSER_CHARS, ui/src/App.jsx:402),
// the paste that attaches as a text file of its own (ui/src/App.jsx:4901), the files a draft holds (MAX_COMPOSER_ATTACHMENTS,
// ui/src/App.jsx:393) and the largest image and other file the server keeps (src/gui-server.mjs, /api/attachments/blob).

/** The longest draft Send takes, in characters (COMPOSER-TEXT-01): a longer one is never cut, and Send is off until it is shortened. */
export const MAX_DRAFT_CHARS = 200_000;
/** The longest message that can go as a step's refusal (REQUEST-REFUSE-01), as the server takes its note. */
export const MAX_NOTE_CHARS = 4000;
/** A paste of this many characters or more attaches as a text file of its own (COMPOSER-PASTE-01). */
export const LONG_PASTE_CHARS = 32_768;
/** The files a draft holds (COMPOSER-ATTACH-01): files past that are left out, and the note line says how many. */
export const MAX_FILES = 100;
/** The largest image the server keeps. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** The largest file of any other kind the server keeps. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
