import { t } from "../strings/strings";

// The error screen's report (LAYOUT-ERROR-01): the error's name and message, the first 40 lines of its stack, the page's address
// without its query, the new UI's build, the server's version, the time and the platform. It holds nothing the person wrote or set:
// no setting's value, draft, message, key or token.

export const STACK_LINES = 40;

export interface ErrorFacts {
  readonly name: string;
  readonly message: string;
  readonly stack: string | null;
}

/** The name, message and stack of what was thrown, whether an Error or any other value. */
export function describeError(error: unknown): ErrorFacts {
  if (error instanceof Error) return { name: error.name || "Error", message: error.message, stack: typeof error.stack === "string" ? error.stack : null };
  if (error !== null && typeof error === "object") {
    const shaped = error as { name?: unknown; message?: unknown; stack?: unknown };
    if (typeof shaped.message === "string") {
      return { name: typeof shaped.name === "string" && shaped.name ? shaped.name : "Error", message: shaped.message, stack: typeof shaped.stack === "string" ? shaped.stack : null };
    }
  }
  return { name: "Error", message: String(error), stack: null };
}

export interface ReportFacts {
  readonly error: unknown;
  /** The page's address without its query or fragment. */
  readonly address: string;
  readonly build: string;
  readonly serverVersion: string | null;
  readonly time: Date;
  readonly platform: string | null;
}

/** The report as the screen shows it and Copy error copies it, one fact a line. */
export function errorReport(facts: ReportFacts): string {
  const { name, message, stack } = describeError(facts.error);
  const stackLines = stack ? stack.split(/\r?\n/).slice(0, STACK_LINES) : [];
  return [
    t("error.report.heading"),
    t("error.report.error", { name, message: message || t("error.noMessage") }),
    ...(stackLines.length ? [t("error.report.stack"), ...stackLines] : [t("error.report.noStack")]),
    t("error.report.address", { address: facts.address }),
    t("error.report.build", { build: facts.build }),
    facts.serverVersion ? t("error.report.server", { version: facts.serverVersion }) : t("error.report.serverUnknown"),
    t("error.report.time", { time: facts.time.toISOString() }),
    facts.platform ? t("error.report.platform", { platform: facts.platform }) : t("error.report.platformUnknown"),
  ].join("\n");
}

/** The page's address without its query or fragment, which may hold what the person typed. */
export function pageAddress(location: Pick<Location, "origin" | "pathname">): string {
  return location.origin + location.pathname;
}

/** The platform the page runs on, as the browser names it. */
export function platformName(navigator: Navigator): string | null {
  const data = (navigator as Navigator & { userAgentData?: { platform?: unknown } }).userAgentData;
  const platform = typeof data?.platform === "string" && data.platform ? data.platform : navigator.platform;
  return platform || null;
}
