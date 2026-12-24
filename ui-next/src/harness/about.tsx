import { lazy, Suspense, type ComponentType } from "react";
import type { HarnessStatus } from "./status";

// The words of a harness's state, for parts of the app's first load (PERF-BUDGET-01): most windows never say one, so they come when one does.
// Without them the line they belong to stands all the same.
interface Props {
  readonly status: HarnessStatus;
  readonly harness: string;
}
const words = (name: "HarnessAbout" | "HarnessTip") => lazy<ComponentType<Props>>(() => import("./HarnessAbout").then(module => ({ default: module[name] }), () => ({ default: () => null })));
const About = words("HarnessAbout");
const Tip = words("HarnessTip");

export const HarnessAbout = (props: Props) => <Suspense fallback={null}><About {...props} /></Suspense>;
export const HarnessTip = (props: Props) => <Suspense fallback={null}><Tip {...props} /></Suspense>;
