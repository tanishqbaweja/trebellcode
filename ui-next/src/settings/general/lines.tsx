import { useEffect, useState } from "react";
import { sharedRuntimeCapabilities } from "../../../../src/runtime-capabilities.mjs";
import { useHarnessChoices, useChoicesRead } from "../../app/harness-choices";
import { listed } from "../../format/names";
import { useTimes } from "../../format/times";
import { harnessWords } from "../../sidebar/rows";
import { t, type StringId } from "../../strings/strings";
import type { Parts } from "../parts";

// What stands under a setting of General and depends on more than the setting (SETTINGS-GENERAL-01): which harnesses cannot do it, by what
// each harness can do and never by its name, and how a time reads now.

function Without({ words, can }: { readonly words: StringId; readonly can: "steering" | "compaction" }) {
  const choices = useHarnessChoices();
  const read = useChoicesRead();
  const names = choices.filter(({ harness }) => harness !== "native" && sharedRuntimeCapabilities(harness)[can] !== true).map(({ harness }) => harnessWords(harness));
  return read && names.length > 0 ? <p data-tb="settings.without">{t(words, { harnesses: listed(names) })}</p> : null;
}
const AlwaysWaits = () => <Without words="settings.general.followUps.always" can="steering" />;
const NoCompaction = () => <Without words="settings.general.compact.notIn" can="compaction" />;

function TimesSample() {
  const times = useTimes();
  const [now, setNow] = useState(Date.now);
  // The sample is a clock like any other in the window: it is right to the minute.
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), 60_000 - (Date.now() % 60_000));
    return () => clearTimeout(timer);
  }, [now]);
  return <p data-tb="settings.sample">{t("settings.general.clock.sample", { time: times.clock(now), date: times.day(now) })}</p>;
}

export const GENERAL_PARTS: Readonly<Record<string, Parts>> = {
  "general.followUps": { Line: AlwaysWaits },
  "general.clock": { Line: TimesSample },
  "general.compact": { Line: NoCompaction },
};
