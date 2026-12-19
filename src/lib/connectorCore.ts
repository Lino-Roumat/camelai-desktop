import type { ToolDefinition } from "./toolCore";
export type ConnectorKind = "github" | "github_oauth" | "mcp";
export const GITHUB_API_ENDPOINT = "https://api.github.com/";
export const GITHUB_ENDPOINT = "https://api.githubcopilot.com/mcp/";
export interface ConnectorTool { name: string; description: string; schema: Record<string, unknown> }
export interface ConnectorConfig {
  kind: ConnectorKind;
  address: string;
  account?: string;
  connected: boolean;
  enabled: boolean;
  allowRemoteModel: boolean;
  tools: ConnectorTool[];
  selected: string[];
}
export const emptyConnector = (kind: ConnectorKind): ConnectorConfig => ({
  kind, address: kind === "github" ? GITHUB_ENDPOINT : kind === "github_oauth" ? GITHUB_API_ENDPOINT : "", connected: false, enabled: false,
  allowRemoteModel: false, tools: [], selected: [],
});
export const connectorLabel = (kind: ConnectorKind) => kind === "github" ? "GitHub" : kind === "github_oauth" ? "GitHub account" : "Custom MCP";
const safeName = (name: string) => /^[A-Za-z0-9_.-]{1,64}$/.test(name);
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function normalizeEndpoint(kind: ConnectorKind, address: string) {
  const url = new URL(address.trim());
  if (url.href.length > 200 || url.username || url.password || url.search || url.hash ||
    (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw Error("Use an HTTPS endpoint, or HTTP on localhost, without embedded credentials.");
  }
  if (kind === "github" && url.href !== GITHUB_ENDPOINT) throw Error("GitHub must use its official endpoint.");
  if (kind === "github_oauth" && url.href !== GITHUB_API_ENDPOINT) throw Error("GitHub must use its official API.");
  return url.href;
}
export function normalizeCatalog(raw: unknown): ConnectorTool[] {
  if (!Array.isArray(raw)) return [];
  const out: ConnectorTool[] = [];
  for (const t of raw.slice(0, 24)) {
    if (!record(t) || typeof t.name !== "string" || !safeName(t.name) || !record(t.schema) || t.schema.type !== "object" ||
        JSON.stringify(t.schema).length > 10000 || out.some(v => v.name === t.name)) continue;
    out.push({name:t.name, description:typeof t.description === "string" ? t.description.slice(0,380) : "", schema:t.schema});
  }
  return out;
}
export function validateConnectorArgs(schema: Record<string, unknown>, args: Record<string, unknown>) {
  if (!record(args) || Object.keys(args).length > 24 || JSON.stringify(args).length > 1800) throw Error("Connector arguments exceed their limit.");
  const props = record(schema.properties) ? schema.properties : {};
  for (const k of Array.isArray(schema.required) ? schema.required : []) {
    if (typeof k !== "string" || !Object.prototype.hasOwnProperty.call(args,k)) throw Error("Missing required connector argument.");
  }
  for (const [k,v] of Object.entries(args)) {
    const p = Object.prototype.hasOwnProperty.call(props,k) ? props[k] : undefined;
    if (!record(p)) throw Error("Unknown connector argument.");
    const valid = p.type === "integer" ? typeof v === "number" && Number.isSafeInteger(v) :
      p.type === "number" ? typeof v === "number" && Number.isFinite(v) :
      p.type === "array" ? Array.isArray(v) : p.type === "object" ? record(v) :
      p.type === "null" ? v === null : ["string","boolean"].includes(String(p.type)) && typeof v === p.type;
    if (!valid || (Array.isArray(p.enum) && !p.enum.some(e=>JSON.stringify(e)===JSON.stringify(v)))) throw Error("Connector argument has the wrong type or value.");
  }
  return args;
}
export function connectorAllowed(config: ConnectorConfig | undefined, localOnly: boolean, remoteModel: boolean) {
  return !!config?.connected && !!config.enabled && !localOnly && (!remoteModel || config.allowRemoteModel);
}
function describe(tool: ConnectorTool) {
  const props = record(tool.schema.properties) ? tool.schema.properties : {};
  const required = Array.isArray(tool.schema.required) ? tool.schema.required : [];
  const args = Object.entries(props).slice(0,24).map(([k,p])=>{
    if (!record(p) || !safeName(k)) return "";
    const hint = typeof p.description === "string" ? p.description.replace(/[\u0000-\u001f]/g," ").slice(0,75) : "";
    const values = Array.isArray(p.enum) ? " enum " + JSON.stringify(p.enum).slice(0,150) : "";
    return k + (required.includes(k) ? " (required)" : "") + ": " + String(p.type) + values + (hint ? " — " + hint : "");
  }).filter(Boolean).join("; ");
  return (tool.description + ". Arguments: " + args).slice(0,750);
}
export type ConnectorExecutor = (config: ConnectorConfig, tool: ConnectorTool, args: Record<string,unknown>, signal: AbortSignal) => Promise<string>;
export function connectorDefinitions(configs: ConnectorConfig[], localOnly: boolean, remoteModel: boolean, execute: ConnectorExecutor): ToolDefinition[] {
  const definitions: ToolDefinition[] = [];
  for (const config of configs.slice(0,3)) {
    if (!connectorAllowed(config,localOnly,remoteModel)) continue;
    let address: string;
    try { address = normalizeEndpoint(config.kind,config.address); } catch { continue; }
    for (const tool of normalizeCatalog(config.tools).filter(t=>config.selected.includes(t.name)).slice(0,config.kind === "github_oauth" ? 16 : 8)) {
      definitions.push({
        name: "connector_" + config.kind + "_" + tool.name,
        description: connectorLabel(config.kind) + " (external): " + describe(tool),
        schema: tool.schema,
        risk: "sensitive",
        grant: { key: "connector_" + config.kind + "_" + tool.name + "@" + address, label: connectorLabel(config.kind) + ": " + tool.name + (config.kind === "mcp" ? " (" + address + ")" : "") },
        validate: args => validateConnectorArgs(tool.schema,args),
        approval: args => "Allow " + connectorLabel(config.kind) + " tool " + tool.name + " at " + address + "?\n\nArguments: " + JSON.stringify(args,null,2) +
          "\n\nThis may read or change data. Results go to " + (remoteModel ? "the selected remote model" : "your local model") + ". The answer is saved in chat history; later use of a remote model may send that history.",
        execute: async (args,signal) => ({text:await execute({...config,address},tool,args,signal)}),
      });
    }
  }
  return definitions;
}
