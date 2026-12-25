/**
 * What a part of the app that loads later takes of what the server tells by itself, by the message's method. It says so as its code loads. Until then
 * nobody shows such a thing, and the part reads it as it opens.
 */
export const pushed = new Map<string, (params: unknown) => void>();
