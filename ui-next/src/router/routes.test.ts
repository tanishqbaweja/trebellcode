import assert from "node:assert/strict";
import test from "node:test";
import { HOME, parseRoute, routePath, type Route } from "./routes";

// The new UI's own unit tests sit beside the code they test and run in npm test, with Node's test runner through tsx. This one holds
// the routes' round trip: the address made for a route names that route again.
test("the address made for a route names that route again", () => {
  const routes: Route[] = [HOME, { name: "thread", threadId: "th 1/2" }, { name: "gallery", entry: null }, { name: "gallery", entry: "shell" }];
  for (const route of routes) assert.deepEqual(parseRoute(routePath(route, "/next/"), "/next/"), route);
});
