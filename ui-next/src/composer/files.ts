import { MAX_FILE_BYTES, MAX_IMAGE_BYTES } from "./limits";

// The kinds of file a draft holds and their limits (COMPOSER-ATTACH-01). A chip shows the mark of its file's kind: an image, a recording,
// a video, a document, the text file of a long paste (COMPOSER-PASTE-01), or another file. The browser names most files' types; a file it
// names none for is told by its extension, as the classic tells a video (isVideoAttachment, ui/src/composer-state.js, LEDGER-COMP-147).

export type FileKind = "image" | "audio" | "video" | "document" | "pasted" | "file";
export const FILE_KINDS: readonly FileKind[] = ["image", "audio", "video", "document", "pasted", "file"];

const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;
const AUDIO_EXTENSIONS = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac)$/i;
const VIDEO_EXTENSIONS = /\.(mp4|mov|mkv|webm|avi|m4v|mpeg|mpg)$/i;
// PDFs, and the documents whose text Trebell reads for the harnesses (src/document-reading.mjs), with the older Office formats.
const DOCUMENT_EXTENSIONS = /\.(pdf|docx?|odt|rtf|epub|xlsx?|ods|pptx?|odp|ipynb)$/i;

/** The kind of a file the person attached, from the type the browser names and its name. */
export function fileKind(name: string, type: string): Exclude<FileKind, "pasted"> {
  const mime = type.toLowerCase();
  if (mime.startsWith("image/") || (!mime && IMAGE_EXTENSIONS.test(name))) return "image";
  if (mime.startsWith("audio/") || (!mime && AUDIO_EXTENSIONS.test(name))) return "audio";
  if (mime.startsWith("video/") || VIDEO_EXTENSIONS.test(name)) return "video";
  if (mime === "application/pdf" || DOCUMENT_EXTENSIONS.test(name)) return "document";
  return "file";
}

/**
 * The limit a file is over, known from its size before it is read: an image's 10 MB, or any other file's 50 MB; null for a file within
 * its limit. The server keeps an image by its type, so a file is an image here when the browser names it one.
 */
export function limitOver(size: number, type: string): "image" | "file" | null {
  const image = type.toLowerCase().startsWith("image/");
  return size > (image ? MAX_IMAGE_BYTES : MAX_FILE_BYTES) ? (image ? "image" : "file") : null;
}
