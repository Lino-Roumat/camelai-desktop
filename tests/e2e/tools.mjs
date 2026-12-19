// End-to-end tool flow: real UI and database, mocked model and network.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { startBackend, initScript } from "./mock-backend.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = createRequire(execSync("npm root -g").toString().trim() + "/")("playwright")); }
const { server, db, port } = await startBackend(5192);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
await page.addInitScript(initScript(port));
const composer = page.locator("textarea").last();
const side = page.locator("aside");
const newChat = async () => { await side.getByText("New chat", {exact:true}).first().click(); await composer.waitFor(); };
const stop = page.getByRole("button",{name:"Stop",exact:true});
const submit = async text => {
  await composer.fill(text);
  await page.waitForFunction(() => !!document.querySelector('button[aria-label="Send"]') && !document.querySelector('button[aria-label="Send"]').disabled);
  await composer.press("Enter");
};
const requests = () => page.evaluate(() => window.__searchReqs?.length ?? 0);
const allow = async () => { await page.getByRole("button",{name:"Accept once",exact:true}).last().click(); };
try {
  await page.goto(process.env.APP_URL ?? "http://localhost:1420");
  await composer.waitFor();
  await submit("/search weather");
  await page.getByText("Enable Web search in Settings", {exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),0);
  const openTools = async () => {
    await side.getByText("Settings",{exact:true}).click();
    await page.getByRole("button",{name:"Tools & Connectors",exact:true}).click();
  };
  await openTools();
  const enable = page.getByRole("switch",{name:"Web search"});
  assert.equal(await enable.getAttribute("aria-checked"),"false");
  await enable.click();
  // Tavily is the default service: switched on but no key yet means search is not ready.
  await page.getByRole("textbox",{name:"Tavily key"}).waitFor();
  assert.equal(await page.getByRole("textbox",{name:"SearXNG server"}).count(),0);
  await newChat();
  await submit("/search weather");
  await page.getByText("Finish setting up web search", {exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),0);
  // A wrong key is checked, refused and not kept.
  await openTools();
  await page.getByRole("textbox",{name:"Tavily key"}).fill("tvly-bad");
  await page.getByTestId("search-key-save").click();
  await page.getByRole("alert").filter({hasText:"did not accept the key"}).waitFor();
  assert.equal(await page.evaluate(()=>!!(window.__keys||{})["websearch:tavily"]),false);
  await page.getByRole("textbox",{name:"Tavily key"}).fill("tvly-good");
  await page.getByTestId("search-key-save").click();
  await page.getByText("Key saved",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.__keys["websearch:tavily"]),"tvly-good");
  assert.equal(await page.evaluate(()=>window.__searchReqs.at(-1).service),"tavily");
  await page.evaluate(()=>{window.__searchReqs=[];});
  await newChat();
  await submit("/search public query");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  assert.equal(await requests(),0);
  await page.getByRole("button",{name:"Deny",exact:true}).last().click();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),0);
  await newChat();
  await page.evaluate(()=>window.__replies=["Answer [1]."]);
  await submit("/search public query");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await allow();
  await page.getByText("Web search sources",{exact:true}).waitFor();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),1);
  const req = await page.evaluate(()=>window.__searchReqs[0]);
  assert.equal(req.query,"public query");
  assert.equal(req.service,"tavily");
  assert.ok(db.prepare("SELECT content FROM messages WHERE role='assistant'").all().some(m=>m.content.includes("https://example.org/source")));
  await newChat();
  await page.evaluate(()=>window.__replies=['<tool_call>{"name":"web_search","arguments":{"query":"model query"}}</tool_call>',"Model researched [1]."]);
  await submit("Please look this up");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await allow();
  await page.getByText("Model researched", {exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),2);
  assert.equal(await page.evaluate(()=>window.__searchReqs.at(-1).query),"model query");
  await newChat();
  await page.evaluate(()=>{window.__searchSlow=true;});
  await submit("/search slow search");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await allow();
  await page.getByText("Searching the web…",{exact:true}).first().waitFor();
  await stop.click();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),3);
  assert.ok(db.prepare("SELECT error FROM messages WHERE role='assistant'").all().some(m=>m.error==="Response stopped."));
  // SearXNG stays available as the advanced choice.
  await page.evaluate(()=>{window.__searchSlow=false;});
  await openTools();
  await page.getByTestId("search-service-searxng").click();
  await page.getByRole("textbox",{name:"SearXNG server"}).fill("https://search.example.org");
  await newChat();
  await page.evaluate(()=>window.__replies=["Own server [1]."]);
  await submit("/search own server");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await page.getByText("https://search.example.org",{exact:false}).first().waitFor();
  await allow();
  await page.getByText("Own server",{exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  const own = await page.evaluate(()=>window.__searchReqs.at(-1));
  assert.equal(own.service,"searxng");
  assert.equal(own.endpoint,"https://search.example.org");
  // Explicit natural language is handled by the app without waiting for a model-generated call.
  await newChat();
  await page.evaluate(()=>window.__replies=["Natural search [1]."]);
  await submit("Search the web for the latest local AI models");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await allow();
  await page.getByText("Natural search",{exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  assert.equal(await page.evaluate(()=>window.__searchReqs.at(-1).query),"the latest local AI models");
  // A malformed request gets one correction, with no external action before approval.
  await newChat();
  await page.evaluate(()=>window.__replies=['<tool_call>{"name":"web_search","arguments":', '<tool_call>{"name":"web_search","arguments":{"query":"repaired query"}}</tool_call>',"Recovered [1]."]);
  const before = await requests();
  await submit("What changed today?");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  assert.equal(await requests(),before);
  await allow();
  await page.getByText("Recovered",{exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  // Native tool calls, two separate approvals and continuous citation numbering.
  await newChat();
  await page.evaluate(()=>window.__replies=[
    [{type:"toolCalls",format:"ollama",calls:[{function:{name:"web_search",arguments:{query:"first topic"}}}]}],
    [{type:"toolCalls",format:"ollama",calls:[{function:{name:"web_search",arguments:{query:"second topic"}}}]}],
    "Compared [1] and [2]."
  ]);
  const start = await requests();
  await submit("Compare these two recent topics");
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await allow();
  await page.getByText("second topic",{exact:false}).first().waitFor();
  await page.getByText("Allow web search?",{exact:true}).waitFor();
  await allow();
  await page.getByText("Compared",{exact:false}).first().waitFor();
  await stop.waitFor({state:"detached"});
  assert.equal(await requests(),start+2);
  assert.equal(await page.evaluate(()=>window.__chatReqs.at(-1).messages.filter(m=>m.role==="tool").length),2);
  assert.equal(await page.evaluate(()=>new Set(window.__searchReqs.slice(-2).map(r=>r.requestId)).size),2);
  assert.deepEqual(errors,[]);
  console.log("Tavily key setup, SearXNG option, tool permission, web search, citations, model calls and cancellation passed.");
} finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
