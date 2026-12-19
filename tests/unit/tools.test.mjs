import test from "node:test";
import assert from "node:assert/strict";
import { ToolSession, ToolGrants, parseToolCall, resolveToolCall, isToolCandidate, boundedInt } from "../../src/lib/toolCore.ts";
const call = { name: "test", arguments: { query: "hello" } };
function setup({enabled = true, approved = true, risk = "external", execute = async () => ({text:"ok"}), signal = new AbortController().signal} = {}) {
  const events = [];
  let runs = 0;
  const tool = {name:"test", description:"test", risk, validate: a => {if(typeof a.query !== "string") throw Error("bad query"); return a;}, approval: a => a.query, execute: async (...a) => {runs++; return execute(...a);}};
  const session = new ToolSession([tool], () => enabled, async () => approved, e => events.push(e.status), signal, 1000);
  return {session, events, runs:()=>runs};
}
test("only complete, exact, bounded calls are parsed", () => {
  assert.deepEqual(parseToolCall('<tool_call>{"name":"test","arguments":{"query":"hello"}}</tool_call>'), call);
  assert.equal(parseToolCall('Example <tool_call>{"name":"test","arguments":{}}</tool_call>'), null);
  assert.equal(parseToolCall('<tool_call>{"name":"test","arguments":[]}</tool_call>'), null);
  assert.equal(parseToolCall('<tool_call>{"name":"test","arguments":{},"extra":1}</tool_call>'), null);
  assert.equal(isToolCandidate("  <tool_"), true);
  assert.equal(isToolCandidate("ordinary answer"), false);
  assert.equal(boundedInt(Infinity, 5, 1, 8), 5);
});
test("permission and denial prevent execution", async () => {
  const disabled = setup({enabled:false});
  await assert.rejects(disabled.session.run(call), /disabled/);
  assert.equal(disabled.runs(), 0);
  const denied = setup({approved:false});
  assert.match((await denied.session.run(call)).text, /declined/);
  assert.deepEqual(denied.events, ["approval","denied"]);
  assert.equal(denied.runs(),0);
});
test("validation and single-call budget", async () => {
  const a = setup();
  assert.equal((await a.session.run(call)).text, "ok");
  assert.deepEqual(a.events, ["approval","running","done"]);
  await assert.rejects(a.session.run(call), /limit/);
  assert.equal(a.runs(),1);
  const b = setup();
  await assert.rejects(b.session.run({name:"test",arguments:{}}), /bad query/);
  assert.equal(b.runs(),0);
});
test("cancellation actually aborts execution", async () => {
  const controller = new AbortController();
  let active;
  const a = setup({signal:controller.signal, execute: async (_, signal) => {active=signal; return new Promise(()=>{});}});
  const work = a.session.run(call);
  await new Promise(resolve => setTimeout(resolve, 10));
  controller.abort();
  await assert.rejects(work, /cancelled/);
  assert.equal(active.aborted,true);
  assert.equal(a.events.at(-1), "cancelled");
});

test("timeout aborts the tool and returns a recoverable error", async () => {
  let signal;
  const a = setup({execute: async (_, s) => { signal = s; return new Promise(()=>{}); }});
  await assert.rejects(a.session.run(call), /timed out/);
  assert.equal(signal.aborted, true);
  assert.equal(a.events.at(-1), "error");
});
test("approval is rechecked before execution", async () => {
  let enabled = true, ran = false;
  const tool = {name:"test", description:"test", risk:"destructive", validate:a=>a, approval:()=>"delete?", execute:async()=>{ran=true; return {text:"ok"};}};
  const session = new ToolSession([tool], ()=>enabled, async()=>{enabled=false; return true;}, ()=>{}, new AbortController().signal, 1000);
  await assert.rejects(session.run(call), /disabled/);
  assert.equal(ran,false);
});

test("Qwen's bare tool JSON is recognized, but mixed prose and arbitrary aliases are not executed", () => {
  const raw = '{"tool":"github_repo_tree","arguments":{"owner":"Lino-Roumat","repo":"Prometheus-Desktop","ref":"main"}}';
  const parsed = parseToolCall(raw);
  assert.equal(isToolCandidate(raw), true);
  assert.equal(parsed.name, "github_repo_tree");
  assert.equal(resolveToolCall(parsed, [{name:"connector_github_oauth_repo_tree"}]).name, "connector_github_oauth_repo_tree");
  assert.equal(parseToolCall("Example: " + raw), null);
  assert.equal(parseToolCall(raw + raw), null);
  assert.equal(parseToolCall('{"tool":"github_repo_tree","arguments":[] }'), null);
  assert.equal(resolveToolCall({name:"github_write_file",arguments:{}}, []).name,"github_write_file");
});
test("accept for session and always accept skip the prompt for that tool only", async () => {
  const saved = [];
  const grants = new ToolGrants(() => saved, g => saved.push(g));
  const mk = (name) => ({name, description:name, risk:"sensitive", grant:{key:name+"@host", label:name}, validate:a=>a, approval:()=>name, execute:async()=>({text:"ok"})});
  const tools = [mk("a"), mk("b")];
  let prompts = 0;
  let answer = "session";
  const session = new ToolSession(tools, () => true, async (_d, grant) => { prompts++; return grants.record(grant, answer); }, () => {}, new AbortController().signal, 1000, 10, g => grants.allowed(g));
  await session.run({name:"a", arguments:{n:1}});
  await session.run({name:"a", arguments:{n:2}});
  assert.equal(prompts, 1, "session approval reused");
  assert.deepEqual(saved, []);
  answer = "always";
  await session.run({name:"b", arguments:{n:1}});
  assert.equal(prompts, 2);
  assert.deepEqual(saved, [{key:"b@host", label:"b"}]);
  grants.forget();
  await session.run({name:"b", arguments:{n:2}});
  assert.equal(prompts, 2, "always approval survives a new session");
  answer = "once";
  await session.run({name:"a", arguments:{n:3}});
  await session.run({name:"a", arguments:{n:4}});
  assert.equal(prompts, 4, "once approves only the current request");
  answer = "deny";
  const events = [];
  const s2 = new ToolSession([mk("c")], () => true, async (_d, g) => grants.record(g, answer), e => events.push(e.status), new AbortController().signal, 1000, 1, g => grants.allowed(g));
  assert.match((await s2.run({name:"c", arguments:{}})).text, /declined/);
  assert.equal(grants.allowed({key:"c@host"}), false);
});
test("connector and page grants are tied to their destination", async () => {
  const { pageGrant } = await import("../../src/lib/browserCore.ts");
  assert.equal(pageGrant("https://github.com/a/b?x=1").key, "browser_read_page@github.com");
  assert.notEqual(pageGrant("https://evil.example/").key, pageGrant("https://github.com/").key);
});
