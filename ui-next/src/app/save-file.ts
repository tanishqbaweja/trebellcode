/** Gives a text to the browser as a file to keep, wherever the person keeps such files. */
export function saveFile(file: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file;
  link.click();
  // The browser reads the address after the press, so it is not taken back in the same moment.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
