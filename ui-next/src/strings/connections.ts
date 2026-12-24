import type { StringEntry } from "./strings";

/** The words of Connections and Git (docs/ui-spec/strings.md, 18-connections). */
export const CONNECTIONS_STRINGS = {
  "git.style": "Commit and pull request texts",
  "git.style.about": "How the texts Trebell Code writes for you should read.",
  "git.style.repository": "Like the repository",
  "git.style.repository.about": "Follows the last commits and the guidance files of the project.",
  "git.style.conventional": "Conventional Commits",
  "git.style.conventional.about": "Commits read like “feat: add a search”. Pull request titles stay free.",
  "git.style.own": "Your own words",
  "git.style.own.field": "Your instructions",
  "git.style.own.empty": "Until you write some, the texts describe the change in plain words.",
  "git.templates": "Follow pull request templates",
  "git.templates.about": "A description fills in the repository's own template, where it has one on GitHub.",
  "git.merge": "Merge pull requests by",
  "git.merge.about": "What Merge does unless you pick another way there.",
  "git.merge.squash": "Squash",
  "git.merge.commit": "Merge commit",
  "git.merge.rebase": "Rebase",
  "git.settle": "Settle a thread when its pull requests are done",
  "git.settle.about": "Moves a thread to Settled once every pull request linked to it is merged or closed.",
  "git.pull": "Pull projects by themselves",
  "git.pull.about": "Brings a project up to date while it is on its main branch and has nothing of yours in it.",
} as const satisfies Record<string, StringEntry>;
