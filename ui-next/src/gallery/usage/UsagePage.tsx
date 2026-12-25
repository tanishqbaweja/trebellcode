import { useState } from "react";
import { useStore } from "zustand";
import { Refresh } from "../../settings/read";
import { CountAs } from "../../settings/models/CountAs";
import { countable } from "../../settings/models/countable";
import { openCount } from "../../settings/models/count-form";
import { t } from "../../strings/strings";
import type { UsageSums } from "../../protocol/wire";
import { Chart } from "../../usage/Chart";
import { Look } from "../../usage/Look";
import { USAGE_PARTS } from "../../usage/open";
import { Part } from "../../usage/Part";
import { latestTurns, usageLook, usageSums, type UsageLook } from "../../usage/reads";
import { Records } from "../../usage/Records";
import { openRows } from "../../usage/rows";
import { Turns } from "../../usage/Turns";
import { Used } from "../../usage/Used";
import styles from "../Gallery.module.css";
import { SAMPLE_COUNTABLE, SAMPLE_NEVER, SAMPLE_NO_PRICE, SAMPLE_NOTHING, SAMPLE_ONE_NUMBER, SAMPLE_OTHERS, SAMPLE_SPLIT, SAMPLE_SUM, SAMPLE_SUMS, SAMPLE_TURNS, SAMPLE_YOURS } from "./usage-samples";

// The gallery's page of Usage (10-usage): each part as it can stand, by samples. In the app they stand in the window, which reads them from the server.

const LOOK: UsageLook = { time: "30d", place: null, unit: "cost", hidden: ["codex"], table: true };
const read = <Answer,>(answer: Answer | null, failed: string | null = null) => ({ answer: answer && { of: "30d ", answer }, reading: false, readAtMs: answer && Date.now(), failed });
const nothing = (): void => {};

function drawSamples(): void {
  usageLook.setState(LOOK);
  usageSums.store.setState(read(SAMPLE_SUMS));
  latestTurns.store.setState(read(SAMPLE_TURNS));
  openRows.setState({ model: "claude::claude-opus-5-5", turn: "th:tu-8" });
  countable.store.setState({ answer: SAMPLE_COUNTABLE, reading: false, readAtMs: Date.now(), failed: null });
  openCount({ of: null, model: { harness: "codex", provider: null, id: "gpt-6-luna" }, as: undefined });
}

export function UsageGalleryPage() {
  useState(drawSamples);
  const { places } = SAMPLE_SUMS, sums = useStore(usageSums.store), turns = useStore(latestTurns.store);
  const parts = { left: null, used: <Used read={sums} />, turns: <Turns read={turns} places={places} />, records: <Records sums={SAMPLE_SUMS} /> };
  return (
    <main className={styles.page} data-tb="gallery.usage">
      <h1 className={styles.title}>{t("sidebar.usage")}</h1>
      <Refresh readAtMs={Date.now()} reading={false} onRead={nothing} />
      {USAGE_PARTS.map(id => <Part key={id} id={id} state="read">{parts[id]}</Part>)}
      {[SAMPLE_NOTHING, SAMPLE_NEVER, ...SAMPLE_OTHERS].map((each, at) => <Used key={at} read={read(each)} />)}
      <Used read={read<UsageSums>(null, "The usage file is read-only.")} />
      <Turns read={read(null, "The usage file is read-only.")} places={places} />
      <Turns read={read({ all: 0, turns: [] })} places={places} />
      {[SAMPLE_NEVER, ...SAMPLE_OTHERS].map((each, at) => <Records key={at} sums={each} />)}
      {[SAMPLE_SPLIT, SAMPLE_SUM, SAMPLE_YOURS, SAMPLE_NO_PRICE, SAMPLE_ONE_NUMBER].map((row, at) => <Look key={at} row={row} sums={SAMPLE_SUMS} id={`sample-look-${String(at)}`} />)}
      <Chart sums={{ ...SAMPLE_SUMS, by: "hour", bars: SAMPLE_SUMS.bars.slice(0, 24) }} />
      <CountAs labelledBy="" off={false} />
    </main>
  );
}
