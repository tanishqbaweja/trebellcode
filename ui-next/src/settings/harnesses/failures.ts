import { formatSize } from "../../format/sizes";
import type { Job } from "../../protocol/wire";
import { t } from "../../strings/strings";

type Why = Pick<NonNullable<Job["error"]>, "code" | "message" | "facts">;
const MB = 1024 * 1024;

/** Why a sign-in did not go through, in this window's words for the server's code (HARNESS-SIGNIN-01), and what the program itself said. */
export function whyNotSignedIn({ code, message, facts }: Why, harness: string): { readonly words: string | null; readonly said: string | null } {
  switch (code) {
    case "not-finished": return { words: t("harnesses.signIn.notFinished", { count: Number(facts?.["minutes"]) }), said: null };
    case "no-page": return { words: t("harnesses.signIn.noPage", { harness }), said: null };
    case "no-plan": return { words: t("harnesses.signIn.noPlan", { harness }), said: message };
    case "no-start": return { words: t("harnesses.signIn.noStart", { harness }), said: message };
    case "cannot-start": return { words: t("harnesses.why.cannotStart", { harness }), said: message };
    case "no-folder": return { words: t("harnesses.why.noFolder"), said: null };
    case "no-ipv6": return { words: t("harnesses.why.noIpv6"), said: null };
    default: return { words: null, said: message };
  }
}

/**
 * Why installing, updating or removing a harness did not go through, in this window's words for the server's code (HARNESS-INSTALL-01, HARNESS-UPDATE-01),
 * and what the program or the tool said, where the words leave that open or there are none.
 */
export function whyNot({ code, message, facts }: Why, harness: string): { readonly words: string | null; readonly said: string | null } {
  const fact = (name: string): string => String(facts?.[name] ?? "");
  switch (code) {
    case "no-npm": return { words: t("harnesses.failed.noNpm", { harness }), said: null };
    case "no-room": return { words: t("harnesses.failed.noRoom", { harness, needed: formatSize(Number(facts?.["neededMb"]) * MB), free: formatSize(Number(facts?.["freeMb"]) * MB), folder: fact("folder") }), said: null };
    case "bad-download": return { words: t("harnesses.failed.badDownload", { harness }), said: null };
    case "not-for-here": return { words: t("harnesses.failed.notForHere", { harness }), said: null };
    case "offline": return { words: t("harnesses.failed.offline"), said: null };
    case "too-long": return { words: t("harnesses.failed.tooLong", { count: Number(facts?.["minutes"]) }), said: null };
    case "in-use": return { words: t("harnesses.failed.inUse", { harness }), said: null };
    case "unmoved": return { words: t("harnesses.update.same", { harness, version: fact("version"), path: fact("path") }), said: null };
    case "tool-behind": return { words: t("harnesses.update.toolBehind", { tool: fact("tool") }), said: null };
    case "did-not-start": return { words: t("harnesses.failed.didNotStart", { harness }), said: message };
    case "tool-failed": return { words: t("harnesses.failed.toolFailed", { tool: fact("tool") }), said: message };
    default: return { words: null, said: message };
  }
}
