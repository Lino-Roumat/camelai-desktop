import type { ConnectorConfig } from "./connectorCore";
import type { Provider } from "./providers";
import { DEFAULT_LLAMACPP, type LlamaCppSettings } from "./llamacpp";

export interface Project {
  id: string;
  name: string;
  instructions: string;
  model: string | null;
  icon: string | null;
  created_at: number;
  updated_at: number;
}

export interface Chat {
  id: string;
  project_id: string | null;
  title: string;
  model: string | null;
  pinned: number;
  created_at: number;
  updated_at: number;
  summary: string | null;
  folder_id: string | null;
  icon: string | null;
  /** JSON list of knowledge collection ids this chat may read, or null */
  collections: string | null;
  /** 1 prevents saving or retrieving memory in this conversation. */
  memory_disabled?: number;
}

export interface Folder {
  id: string;
  name: string;
  collapsed: number;
  created_at: number;
}

export interface Message {
  id: string;
  chat_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  thinking: string | null;
  model: string | null;
  error: string | null;
  tokens_per_sec: number | null;
  created_at: number;
  prompt_tokens: number | null;
  output_tokens: number | null;
  ttft_ms: number | null;
  total_ms: number | null;
  thinking_ms: number | null;
  translation: string | null;
  translation_lang: string | null;
  reply_to: string | null;
  active: number;
  attachments: string | null;
  /** JSON list of knowledge passages the answer was based on */
  sources: string | null;
  /** Local memory commands and acknowledgements are excluded from model context. */
  memory_local?: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  source_chat_id: string | null;
  created_at: number;
  updated_at: number;
}

export interface SavedPrompt {
  id: string;
  title: string;
  content: string;
  created_at: number;
}

export interface Settings {
  ollamaUrl: string;
  defaultModel: string;
  systemPrompt: string;
  temperature: number;
  numCtx: number;
  thinkingEffort?: Record<string, string>;
  themeId: string;
  colorMode: "system" | "light" | "dark";
  appIcon: string;
  autoUpdate: boolean;
  translateLang: string;
  accent: "theme" | "clay" | "ember" | "teal" | "violet" | "moss";
  font: string;
  headingFont: string;
  codeFont: string;
  zoom: number;
  chatWidth: "narrow" | "normal" | "wide";
  iconStyle: "line" | "pixel";
  sidebarPinned: boolean;
  sidebarWidth: number;
  thoughtsOpen: boolean;
  embedModel: string;
  /** soft UI sounds (send, answer done, errors, toggles) */
  sounds: boolean;
  /** page, menu and message animations (also off when Windows asks for reduced motion) */
  animations: boolean;
  /** Personalization: what Prometheus calls you, and how long answers should be */
  displayName: string;
  responseStyle: "balanced" | "concise" | "detailed";
  memoryEnabled: boolean;
  memoryAllowRemote: boolean;
  /** smart: the chat model also takes short notes after answers; basic: instant rules only */
  memoryLearning?: "smart" | "basic";
  webSearchEnabled?: boolean;
  /** "tavily": hosted service with a free key (default); "searxng": the person's own SearXNG server (advanced) */
  webSearchService?: "tavily" | "searxng";
  /** a Tavily key is saved in the OS key store (the key itself is never in settings) */
  webSearchKeySaved?: boolean;
  webSearchUrl?: string;
  webSearchResults?: number;
  toolMaxCalls?: number;
  toolTimeoutMs?: number;
  /** Tools the person chose "Always accept" for; they run without asking. */
  toolGrants?: { key: string; label: string }[];
  connectors?: ConnectorConfig[];
  /** Blocks connector and online search calls, without changing the selected model. */
  localToolsOnly?: boolean;
  /** Comet companion shown on Home, beside answers and in Appearance; its colour is the Comet accent */
  companion: "kit" | "nova" | "tide" | "sprout" | "mochi" | "honey";
  /** Comet: tint backgrounds, sidebar and lines with the companion's colour (default on) */
  companionTint?: boolean;
  /** each companion's own little sounds for its states (needs Sound effects on; default on) */
  companionSounds?: boolean;
  modelAliases?: Record<string, string>;
  customAccent?: string;
  homeBackground?: boolean;
  backgroundOpacity?: number;
  /** connected model providers (their API keys are NOT here; they live in the Windows credential store) */
  providers: Provider[];
  /** llama.cpp: starting llama-server from Prometheus (the address itself is the "llamacpp" provider) */
  llamacpp: LlamaCppSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  ollamaUrl: "http://127.0.0.1:11434",
  defaultModel: "",
  systemPrompt: "You are Prometheus, a helpful, accurate and friendly assistant running locally on the user's computer.",
  temperature: 0.7,
  numCtx: 8192,
  themeId: "comet",
  colorMode: "system",
  appIcon: "spark",
  autoUpdate: true,
  translateLang: "French",
  accent: "theme",
  font: "theme",
  headingFont: "theme",
  codeFont: "theme",
  zoom: 100,
  chatWidth: "normal",
  iconStyle: "line",
  sidebarPinned: true,
  sidebarWidth: 256,
  thoughtsOpen: false,
  embedModel: "",
  sounds: true,
  animations: true,
  companion: "kit",
  customAccent: "",
  homeBackground: true,
  backgroundOpacity: 35,
  displayName: "",
  responseStyle: "balanced",
  memoryEnabled: true,
  memoryAllowRemote: false,
  memoryLearning: "smart",
  webSearchEnabled: false,
  webSearchService: "tavily",
  webSearchKeySaved: false,
  webSearchUrl: "",
  webSearchResults: 5,
  toolMaxCalls: 12,
  toolTimeoutMs: 15000,
  toolGrants: [],
  connectors: [],
  localToolsOnly: false,
  providers: [],
  llamacpp: DEFAULT_LLAMACPP,
};

export interface ModelInfo {
  name: string;
  size: number;
  parameter_size: string | null;
  family: string | null;
  quantization: string | null;
  capabilities: string[];
  thinking_values?: (boolean | string)[] | null;
  context_length: number | null;
  /** set for models that come from a provider (OpenAI, OpenRouter, a custom address...) instead of Ollama */
  cloud?: { providerId: string; providerName: string; kind: string; local: boolean; modelId: string; label: string; reasoningEffort?: boolean; reasoningLevels?: string[] | null };
}

export interface Collection {
  id: string;
  name: string;
  icon: string | null;
  created_at: number;
  doc_count: number;
  bytes: number;
  indexing: number;
  progress: number;
}

export interface KDocument {
  id: string;
  collection_id: string;
  name: string;
  mime: string | null;
  size: number;
  text: string;
  status: "indexing" | "ready" | "failed";
  error: string | null;
  progress: number;
  chunk_count: number;
  embedded: number;
  created_at: number;
}

/** A passage from a document that an answer was based on. */
export interface Source {
  n: number;
  doc_id: string;
  doc: string;
  collection_id: string;
  text: string;
}
