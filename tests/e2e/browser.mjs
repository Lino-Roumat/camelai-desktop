import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { startBackend,initScript } from "./mock-backend.mjs";
const require=createRequire(import.meta.url);
let chromium;
try {({chromium}=require("playwright"));} catch {({chromium}=createRequire(execSync("npm root -g").toString().trim()+"/")("playwright"));}
const {server,port}=await startBackend(5194);
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.addInitScript(initScript(port));
try{
  await page.goto(process.env.APP_URL??"http://localhost:1420");
  const composer=page.locator("textarea").last();
  await composer.waitFor();
  await page.getByRole("button",{name:"Open browser panel",exact:true}).click();
  const panel=page.getByTestId("browser-panel");
  await panel.getByLabel("Website address").fill("example.com");
  await panel.getByRole("button",{name:"Open website",exact:true}).click();
  await panel.getByText("Example website",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.__browserPage.url),"https://example.com/");
  await panel.getByRole("button",{name:"Ask Prometheus",exact:true}).click();
  assert.match(await composer.inputValue(),/^\/page /);
  await composer.fill("/page Describe the website");
  await page.evaluate(()=>window.__replies=["The page contains example content."]);
  await composer.press("Enter");
  await page.getByRole("dialog",{name:"Allow page access?"}).waitFor();
  assert.equal(await page.evaluate(()=>window.__browserReads??0),0);
  await page.getByRole("button",{name:"Accept once",exact:true}).last().click();
  await page.getByText("The page contains example content.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.__browserReads),1);
  await panel.getByRole("button",{name:"Close browser",exact:true}).click();
  await panel.waitFor({state:"detached"});
  await page.waitForFunction(()=>window.__browserPage===null);
  assert.deepEqual(errors,[]);
  console.log("Browser panel, website navigation, permission and close passed.");
} finally {await browser.close();await new Promise(r=>server.close(r));}
