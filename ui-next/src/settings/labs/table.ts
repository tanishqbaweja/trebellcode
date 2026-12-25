import type { StringId } from "../../strings/strings";
import type { ValueSetting } from "../table";
import { nextUiOf } from "../values";

// Labs, one switch for each thing that is not finished (SETTINGS-LABS-01). While nothing is being tested, Settings has no such section.

/** A thing to test: a switch, off as it comes. about: what it does, and what may still go wrong. */
export function inLabs(key: string, name: StringId, about: StringId, words: string): ValueSetting {
  const held = (settings: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> => {
    const labs = nextUiOf(settings)["labs"];
    return typeof labs === "object" && labs !== null ? (labs as Readonly<Record<string, unknown>>) : {};
  };
  return {
    id: `labs.${key}`, name, about, place: "first", came: false, control: { kind: "switch" }, words,
    read: settings => held(settings)[key] === true,
    // What is off is not kept, so that a thing that is gone leaves nothing behind.
    change: value => settings => {
      const others = Object.entries(held(settings)).filter(([other]) => other !== key), labs = value === true ? [...others, [key, true] as const] : others;
      return { nextUi: { labs: labs.length > 0 ? Object.fromEntries(labs) : null } };
    },
  };
}

/** What is being tested now. */
export const LABS: readonly ValueSetting[] = [];
