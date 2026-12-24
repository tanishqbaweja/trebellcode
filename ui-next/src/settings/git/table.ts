import type { Setting, SettingValue } from "../table";
import type { Settings } from "../values";

// Git: the texts Trebell Code writes, merging and pulling (CONNECT-GIT-01), and threads whose pull requests are done (CONNECT-REVIEW-01).
const oneOf = (settings: Settings, key: string, values: readonly string[]): SettingValue => values.find(value => value === settings[key]) ?? values[0]!;

export const GIT: readonly Setting[] = [
  {
    // The style and the person's own words for it are one setting in two keys, so a project has both for itself or neither (git/style.tsx).
    id: "git.style", name: "git.style", about: "git.style.about", place: "first", came: "repository", project: ["sourceControlTextStyle", "sourceControlCustomInstructions"],
    control: { kind: "choice", options: [{ value: "repository", name: "git.style.repository" }, { value: "conventional", name: "git.style.conventional" }, { value: "custom", name: "git.style.own" }] },
    read: settings => oneOf(settings, "sourceControlTextStyle", ["repository", "conventional", "custom"]), change: value => ({ sourceControlTextStyle: value }),
    words: "commit message description Conventional Commits instructions",
  },
  {
    id: "git.templates", name: "git.templates", about: "git.templates.about", place: "first", came: true, project: ["sourceControlFollowTemplates"], control: { kind: "switch" },
    read: settings => settings["sourceControlFollowTemplates"] !== false, change: value => ({ sourceControlFollowTemplates: value }),
    words: "PR template description",
  },
  {
    id: "git.merge", name: "git.merge", about: "git.merge.about", place: "first", came: "squash", project: ["sourceControlMergeMethod"],
    control: { kind: "choice", options: [{ value: "squash", name: "git.merge.squash" }, { value: "merge", name: "git.merge.commit" }, { value: "rebase", name: "git.merge.rebase" }] },
    read: settings => oneOf(settings, "sourceControlMergeMethod", ["squash", "merge", "rebase"]), change: value => ({ sourceControlMergeMethod: value }),
    words: "merge method rebase merge commit",
  },
  {
    id: "git.settle", name: "git.settle", about: "git.settle.about", place: "first", came: false, control: { kind: "switch" },
    read: settings => settings["autoSettleMergedThreads"] === true, change: value => ({ autoSettleMergedThreads: value }),
    words: "merged closed finished tidy",
  },
  {
    id: "git.pull", name: "git.pull", about: "git.pull.about", place: "first", came: false, project: ["autoPull"], control: { kind: "switch" },
    read: settings => settings["autoPull"] === true, change: value => ({ autoPull: value }),
    words: "auto pull fetch sync up to date",
  },
];
