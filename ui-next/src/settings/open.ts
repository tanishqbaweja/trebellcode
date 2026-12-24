import { NARROW_NARROW } from "../shell/sizes";
import { feedback } from "../sidebar/actions";
import { setup } from "../socket/bootstrap";
import { sectionOf } from "./sections";
import { isSection, lastSection, showSection } from "./window";

// The ways into Settings (SETTINGS-WINDOW-01): a way can name the setting it is about, which then shows marked with the keyboard in it.
// Step 3 builds the sections one after the other. A way into one that is still the classic UI's leads there, as before.
export * from "./window";

/** Opens the small dialog that leads to the classic UI. */
export const openClassic = (): void => feedback.setState({ dialog: { kind: "classic" } });

/** Opens Settings, at a setting when the way names one: else at the section open last, or in a narrow window, which has room for one of its two halves, at the rail. */
export function openSettings(setting?: string, place: string | null = null, provider: string | null = null): void {
  if (setting === undefined) showSection(window.innerWidth <= NARROW_NARROW ? null : lastSection());
  else if (place !== null) showSection("projects", { setting, focus: true, place });
  else if (isSection(sectionOf(setting))) showSection(sectionOf(setting), { setting, focus: true, provider });
  else openClassic();
}
/** Opens Settings where a provider of Trebell Native is set up, the one picked there unless another is given: at its key while none works, else at the pick. */
export function openProvider(id: string | null = null): void {
  const { provider: picked, providers, needsKey } = setup.getState(), provider = id ?? picked;
  const works = provider === picked && !needsKey && providers?.find(row => row.id === provider)?.test?.ok !== false;
  openSettings(works ? "models.provider" : "models.key", null, provider === picked ? null : provider);
}
