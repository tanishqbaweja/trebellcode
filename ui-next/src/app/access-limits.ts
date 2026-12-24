import { useEffect } from "react";
import { create } from "zustand";
import { ACCESS_LEVELS, type AccessLimits } from "../composer/choices";
import type { ComposerRuntime } from "../composer/saved-picks";

// The access levels a harness will not run at for a profile in a folder (COMPOSER-ACCESS-01): the person's settings, a project's or an
// administrator's can turn one off. The server reads them where the harness does. The window asks as a composer shows, unless it asked less
// than a minute ago, and as the person comes back to it, since they change such a setting somewhere else. What cannot be read limits nothing.
const KEEP_MS = 60_000;
const NONE: AccessLimits = Object.freeze({});
const useLimits = create<Readonly<Record<string, { readonly limits: AccessLimits; readonly readAtMs: number }>>>(() => ({}));
const reading = new Set<string>();

async function read(key: string, harness: string, profile: string | null, cwd: string | null, back: boolean): Promise<void> {
  if (reading.has(key) || (!back && Date.now() - (useLimits.getState()[key]?.readAtMs ?? 0) < KEEP_MS)) return;
  reading.add(key);
  try {
    const query = new URLSearchParams({ harness, ...(profile ? { profile } : {}), ...(cwd ? { cwd } : {}) });
    const response = await fetch(`/api/access-limits?${query.toString()}`, { cache: "no-store", headers: { accept: "application/json" } });
    const given = ((await response.json()) as { readonly limits?: Readonly<Record<string, unknown>> } | null)?.limits ?? {};
    const limits = Object.fromEntries(ACCESS_LEVELS.flatMap(level => typeof given[level] === "string" && given[level] ? [[level, given[level]]] : []));
    if (response.ok) useLimits.setState({ [key]: { limits, readAtMs: Date.now() } });
  } catch {
    // The levels stay as they are offered. A harness that refuses one says so in the turn.
  } finally {
    reading.delete(key);
  }
}

/** profile: undefined while the thread is not read yet, which is asked nothing. cwd: the folder the thread works in, or null for none. */
export function useAccessLimits(harness: ComposerRuntime, profile: string | null | undefined, cwd: string | null): AccessLimits {
  const key = JSON.stringify([harness, profile ?? null, cwd]);
  useEffect(() => {
    if ((harness !== "claude" && harness !== "codex") || profile === undefined) return;
    const look = (back: boolean) => void read(key, harness, profile, cwd, back);
    const back = () => look(true);
    look(false);
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [key, harness, profile, cwd]);
  return useLimits(state => state[key]?.limits ?? NONE);
}
