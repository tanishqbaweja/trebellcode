// A helper module of the fixture's tests/ that declares its case on the test it is given: the test runs in the file that
// passes node:test's test in, and neither file shows it to the script.
export function declareCases(declare) {
  declare("a case the helper module declares", () => {});
}
