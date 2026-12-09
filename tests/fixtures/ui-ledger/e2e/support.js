// A helper module is not a spec file, and this one declares no test, so the suite has nothing outside its spec files.
export function sharedSetup() {
  return { test: "a word, not a declaration" };
}
