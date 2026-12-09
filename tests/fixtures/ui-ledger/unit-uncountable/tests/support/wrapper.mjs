import nodeTest from "node:test";

// A wrapper of node:test's test in a function of its own: the script does not follow what a function returns, and the
// test it declares sits in this helper module, outside the test file that calls it.
export default function test(title, body) {
  return nodeTest(title, body);
}
