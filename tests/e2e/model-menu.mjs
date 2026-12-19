// The model menu, Settings > Models page and Add a provider steps: keyboard use, favourites, filters, states,
// deep links back and forth, a local server preset (LM Studio) and the neutral Get models catalogue.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { startBackend, initScript } from "./mock-backend.mjs";
import { startMockOpenAI } from "./mock-openai.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = createRequire(execSync("npm root -g").toString().trim() + "/")("playwright")); }

const { server, port } = await startBackend(5189);
const ai = await startMockOpenAI(5190);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("ERR_CONNECTION_REFUSED")) errors.push(m.text().slice(0, 140)); });
page.on("pageerror", (e) => errors.push("PAGEERR " + e.message));
await page.addInitScript(initScript(port));
await page.goto(process.env.APP_URL ?? "http://localhost:1420");
await page.waitForSelector("textarea");
let failures = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "  " + extra)); if (!ok) failures++; };
const menu = '[data-testid="model-menu"]';

// ---- the picker: keyboard ----
await page.click(menu);
await page.waitForSelector('[role="listbox"]');
check("search box is focused", await page.evaluate(() => document.activeElement?.getAttribute("role") === "combobox"));
check("both models listed as options", (await page.locator('[role="option"]').count()) === 2);
check("selected model marked", (await page.locator('[role="option"][aria-selected="true"]').count()) === 1);
await page.keyboard.press("ArrowDown");
await page.keyboard.press("Enter");
await page.waitForTimeout(150);
check("arrow keys + Enter choose a model", (await page.locator(menu).innerText()).includes("vision:1b"));
check("menu closed after choosing", (await page.locator('[role="listbox"]').count()) === 0);
await page.click(menu);
await page.keyboard.type("zzz");
check("no-match message", await page.isVisible('[data-testid="model-nomatch"]'));
await page.keyboard.press("Escape");
check("Escape closes the menu", (await page.locator('[role="listbox"]').count()) === 0);

// ---- favourites persist ----
await page.click(menu);
await page.locator('[role="option"]:has-text("mock:1b") [data-testid="model-fav"]').click({ force: true });
check("favourite stays in the menu open", await page.isVisible('[role="listbox"]'));
await page.keyboard.press("Escape");
await page.click(menu);
check("favourite star is filled after reopening", (await page.locator('[role="option"]:has-text("mock:1b") [data-testid="model-fav"] svg.fill-ac').count()) === 1);
await page.keyboard.press("Escape");

// ---- footer: manage, then Back returns to the chat ----
await page.click(menu);
await page.click('[data-testid="menu-manage-models"]');
await page.waitForSelector('[data-testid="models-pc"]');
check("Manage opens Settings > Models on this PC", await page.isVisible("text=Engines on this PC") && await page.isVisible("text=Installed in Ollama"));
check("settings content is centred, not squeezed left", await page.evaluate(() => { const r = document.querySelector('[data-testid="models-pc"]').getBoundingClientRect(); return r.left > 300 && r.width > 600; }));
check("no Meta Llama promotion", !(await page.isVisible("text=Get Meta Llama")));
await page.screenshot({ path: "/tmp/mm-settings-pc.png" });
await page.getByRole("button", { name: "Back", exact: true }).first().click();
await page.waitForTimeout(300);
check("Back returns to the chat", await page.isVisible("textarea"));

// ---- local server preset (LM Studio) through the menu footer ----
await page.click(menu);
await page.click('[data-testid="menu-add-provider"]');
await page.waitForSelector('[data-testid="add-step-choose"]');
check("Add provider from the menu opens the steps at Choose", true);
check("llama.cpp is not a provider preset (it is an engine)", (await page.locator('[data-testid="preset-llamacpp"]').count()) === 0 && await page.isVisible("text=llama.cpp and Ollama have their own place"));
check("LM Studio preset listed", await page.isVisible('[data-testid="preset-lmstudio"]'));
await page.click('[data-testid="preset-lmstudio"]');
check("LM Studio default address", (await page.inputValue('[data-testid="provider-url"]')) === "http://127.0.0.1:1234/v1");
check("no key field and no consent box for a local server", !(await page.isVisible('[data-testid="provider-key"]')) && !(await page.isVisible('[data-testid="provider-consent"]')));
check("says it stays on this PC", await page.isVisible("text=stay on this PC"));
// the real default address has no server behind it: a clear error with next steps
await page.click('[data-testid="test-connection"]');
await page.waitForSelector('[data-testid="add-result"]');
check("failed test is explained and helps", (await page.locator('[data-testid="add-result"]').innerText()).includes("http://127.0.0.1:1234/v1") && await page.isVisible("text=Developer tab"));
await page.fill('[data-testid="provider-url"]', "http://localhost:5190/llama/v1");
await page.click('[data-testid="test-connection"]');
await page.waitForFunction(() => document.querySelector('[data-testid="add-result"]')?.textContent.includes("Connected"));
await page.click('[data-testid="connect-provider"]');
await page.waitForSelector('[data-testid="add-step-models"]');
check("step 3 finds the server's models", (await page.locator('[data-testid="add-model-row"]').count()) === 2 && (await page.locator('[data-testid="add-model-row"]').first().innerText()).includes("Llama"));
check(".gguf is hidden in names", !(await page.locator('[data-testid="add-model-row"]').first().innerText()).includes(".gguf"));
await page.screenshot({ path: "/tmp/mm-wizard-models.png" });
await page.click('[data-testid="finish-provider"]');
await page.waitForSelector('[data-testid="provider-card"]');
check("server card says On this PC", (await page.locator('[data-testid="provider-card"]').innerText()).includes("On this PC"));
check("success note", await page.isVisible('[data-testid="provider-success"]'));
check("deep link landed on the Providers tab", await page.isVisible('[data-testid="models-providers"]'));
const store = await page.evaluate(async () => { const r = await fetch("http://localhost:5189/", { method: "POST", body: JSON.stringify({ op: "select", query: "SELECT value FROM settings WHERE key='providers'", values: [] }) }); return JSON.stringify(await r.json()); });
check("provider saved with the lmstudio kind and no key", store.includes("lmstudio") && !store.includes("apiKey"), store.slice(0, 200));
await page.screenshot({ path: "/tmp/mm-settings-providers.png" });

// ---- chat with the local server model from the menu ----
await page.keyboard.press("Control+n");
await page.waitForSelector("textarea");
await page.click(menu);
// The new provider's models load in the background; wait for them instead of racing the first render.
await page.waitForSelector('[data-testid="model-filter-ollama"]', { timeout: 10000 }).catch(() => {});
check("menu shows filter chips now there are two places", (await page.locator('[data-testid^="model-filter-"]').count()) === 3);
check("server group has the Local tag", (await page.locator('[role="listbox"] >> text=Local').count()) >= 2);
await page.click('[data-testid="model-filter-ollama"]');
check("filter limits to this PC", (await page.locator('[role="option"]').count()) === 2);
await page.click('[data-testid="model-filter-all"]');
await page.keyboard.type("llama");
check("typing llama finds the Llama models", (await page.locator('[role="option"]').count()) === 2 && (await page.locator('[role="option"]').first().innerText()).includes("Llama-3.1-8B"));
await page.keyboard.press("Enter");
await page.waitForTimeout(150);
check("trigger shows the Llama model", (await page.locator(menu).innerText()).includes("Llama-3.1-8B-Instruct-Q4_K_M"));
check("Local chats omit the Private badge", !(await page.isVisible('[data-testid="privacy-badge"]')));
await page.fill("textarea", "hello llama");
await page.keyboard.press("Enter");
await page.waitForSelector("text=Cloud answer to: hello llama");
check("chat works over the llama server", true);
check("request needed no key", ai.requests.at(-1).auth === "");

// ---- recent section ----
await page.keyboard.press("Control+n");
await page.waitForSelector("textarea");
await page.click(menu);
check("Favourites section on top", (await page.locator('[data-testid^="model-group-"]').first().getAttribute("data-testid")) === "model-group-fav");
await page.screenshot({ path: "/tmp/mm-menu-full.png" });
await page.keyboard.press("Escape");

// ---- Get models: a neutral catalogue ----
await page.click(menu);
await page.click('[data-testid="menu-get-models"]');
await page.waitForSelector("text=Popular models");
const firstRow = await page.locator("div.rounded-card:has(button[aria-label^='Install '])").first().innerText();
check("catalogue starts with the smallest model", firstRow.includes("1.3 GB"));
check("no family filter, no Best start", (await page.locator('[data-testid^="catalog-fam"]').count()) === 0 && !(await page.isVisible("text=Best start")));
check("memory hint on big models", await page.isVisible("text=Too big for your PC"));
await page.screenshot({ path: "/tmp/mm-get-models.png" });
await page.click('[data-testid="catalog-llamacpp"]');
await page.waitForSelector('[data-testid="llama-panel"]');
check("Get models links to the llama.cpp engine", (await page.getAttribute('[data-testid="engine-card-llamacpp"]', "aria-pressed")) === "true");

// ---- Ollama offline: calm, server models kept ----
await page.evaluate(() => localStorage.setItem("mock.ollamaDown", "1"));
await page.reload();
await page.waitForSelector("textarea");
await page.waitForTimeout(400);
await page.click(menu);
check("menu keeps server models and shows no red box when Ollama is off", (await page.locator('[data-testid="model-offline"]').count()) === 0 && (await page.locator('[role="option"]').count()) >= 2);
await page.keyboard.press("Escape");
check("sidebar does not say Ollama not running", !(await page.locator('[data-testid="engine-status"]').innerText()).includes("Ollama not running"));

check("no React errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
await browser.close(); server.close(); ai.server.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
