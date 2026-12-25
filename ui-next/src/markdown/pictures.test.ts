import assert from "node:assert/strict";
import test from "node:test";
import { mayLoad, onPictures, showPicture, trustedSites, trustSite, trustSites, webPicture } from "./pictures";

test("CONV-TEXT-04, SETTINGS-ACCESS-01 f: a picture of a site the person took back waits again, one that was shown by itself does not, and what draws them hears of it", () => {
  const [one, other, single] = ["https://one.example/a.png", "https://two.example/b.png", "https://one.example/shown.png"].map(address => webPicture(address)!);
  let told = 0;
  const stop = onPictures(() => { told += 1; });
  trustSite(one!);
  trustSite(other!);
  showPicture(single!);
  assert.deepEqual([[...trustedSites()], mayLoad(one!), mayLoad(other!), told], [["https://one.example", "https://two.example"], true, true, 3]);
  trustSites(["https://two.example"]);
  assert.deepEqual([mayLoad(one!), mayLoad(other!), mayLoad(single!), told], [false, true, true, 4]);
  stop();
});
