import type { HarnessStatus } from "./status";
import { stateAbout, stateWord } from "./words";
import { TipLine } from "../sidebar/Tooltip";

interface Props {
  readonly status: HarnessStatus;
  readonly harness: string;
}

/** The sentence of a harness's state after another one, in a notice or a composer's line (HARNESS-STATE-01). */
export function HarnessAbout({ status, harness }: Props) {
  const { words, said } = stateAbout(status, harness, null);
  return <>{words && <> <span data-tb="harness.about">{words}</span></>}{said && <> <span data-tb="harness.said" data-tb-data="">{said}</span></>}</>;
}

/** The state's word and its sentence, in a tooltip. */
export function HarnessTip({ status, harness }: Props) {
  const { words, said } = stateAbout(status, harness, null);
  return <><TipLine>{stateWord(status)}</TipLine>{words && <TipLine>{words}</TipLine>}{said && <TipLine data>{said}</TipLine>}</>;
}
