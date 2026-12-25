import { entriesOf, listFrom, withEntry } from "../../src/connections.mjs";

/**
 * Answers the card of MCP servers as the server does: it takes one entry at a time into one list for every harness, and the settings hold the view of
 * that list. settings: gives the test's settings as they are now. Gives what the card sent.
 */
export async function routeMcpEntries(page,settings){
  const sent=[];let list=listFrom(settings().mcpServers);
  await page.route(/\/api\/connections$/,route=>{
    const change=route.request().postDataJSON();sent.push(change);list=withEntry(list,change);settings().mcpServers=entriesOf(list);
    return route.fulfill({json:{mcpServers:settings().mcpServers}});
  });
  return sent;
}
