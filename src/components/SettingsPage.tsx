import { Brain, Cpu, Database, Download, FileText, Info, Library, Palette, RefreshCw, Settings2, ShieldCheck, Sparkles, UserRound, Volume2, Wrench } from "./icons";
import { useState } from "react";
import { ConnectorSettings } from "./ConnectorSettings";
import { Badge, Button, Segmented, Spinner, Switch } from "./ui";
import { preview, previewCompanion } from "../lib/sound";
import type { ModelInfo, Project, Settings } from "../lib/types";
import { MemoryManager } from "./MemoryManager";
import { WebSearchSettings } from "./WebSearchSettings";
import { COMPANIONS, companionOf } from "../lib/companions";
import { Companion } from "./comet";
import { CompanionMotionPreview } from "./CompanionMotionPreview";
import { FONTS, systemIsDark } from "../lib/appearance";
import type { UpdateState } from "../lib/updater";
import type { LlamaEngine } from "../lib/useLlamaEngine";
import { PrivacyBadge } from "./PrivacyBadge";
import { ModelsSettings, type ModelsIntent } from "./ModelsSettings";
import { Heading, Label, Row, Soon } from "./settingsParts";
import { privacyOf } from "../lib/providers";

export type SettingsSection = "general" | "appearance" | "personalization" | "memory" | "models" | "tools" | "privacy" | "data" | "about";

// The nine sections of the Comet handoff, in its order.
const SECTIONS: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
  { id: "general", label: "General", icon: <Settings2 size={17} /> },
  { id: "appearance", label: "Appearance", icon: <Palette size={17} /> },
  { id: "personalization", label: "Personalization", icon: <UserRound size={17} /> },
  { id: "memory", label: "Memory", icon: <Brain size={17} /> },
  { id: "models", label: "Models", icon: <Cpu size={17} /> },
  { id: "tools", label: "Tools & Connectors", icon: <Wrench size={17} /> },
  { id: "privacy", label: "Privacy & Security", icon: <ShieldCheck size={17} /> },
  { id: "data", label: "Data & Storage", icon: <Database size={17} /> },
  { id: "about", label: "About", icon: <Info size={17} /> },
];

const card = (on: boolean) =>
  `lift overflow-hidden rounded-card border bg-el text-left ${on ? "border-ac shadow-ring" : "border-line hover:border-line2"}`;

const SHORTCUTS: [string, string][] = [
  ["New chat", "Ctrl N"],
  ["Search everything", "Ctrl K"],
  ["Toggle sidebar", "Ctrl B"],
  ["Open settings", "Ctrl ,"],
  ["Zoom in / out / reset", "Ctrl + / - / 0"],
  ["Stop the answer", "Esc"],
];

export function SettingsPage({
  section,
  onSection,
  settings,
  models,
  ollamaOk,
  llama,
  version,
  update,
  counts,
  onCheckUpdate,
  onInstallUpdate,
  onChange,
  onOpenModels,
  modelsIntent,
  onRecheck,
  projects = [],
}: {
  section: SettingsSection;
  onSection: (s: SettingsSection) => void;
  settings: Settings;
  models: ModelInfo[];
  ollamaOk: boolean | null;
  llama: LlamaEngine;
  version: string;
  update: UpdateState;
  counts: { chats: number; notes: number; projects: number };
  onCheckUpdate: () => void;
  onInstallUpdate: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onOpenModels: () => void;
  modelsIntent: ModelsIntent | null;
  onRecheck: () => void;
  projects?: Project[];
}) {
  const s = settings;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex min-h-0 w-full max-w-[1120px] flex-1">
        <nav aria-label="Settings sections" className="w-[232px] shrink-0 space-y-0.5 overflow-y-auto px-4 pb-6 pt-4">
          <h1 className="font-brand mb-4 px-3 text-[26px] font-bold tracking-[-0.02em] text-tx">Settings</h1>
          {SECTIONS.map((x) => (
            <button
              key={x.id}
              onClick={() => onSection(x.id)}
              aria-current={section === x.id ? "page" : undefined}
              className={`group flex h-9 w-full items-center gap-3 whitespace-nowrap rounded-ctl px-3 text-left text-[14px] transition-colors duration-100 ${section === x.id ? "bg-active font-semibold text-tx" : "text-tx hover:bg-hover"}`}
            >
              <span className={`flex h-[18px] w-[18px] items-center justify-center ${section === x.id ? "text-tx" : "text-mu group-hover:text-tx"}`}>{x.icon}</span>
              {x.label}
            </button>
          ))}
        </nav>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-10 pb-16 pt-[4.25rem]">
          <div key={section} className="mx-auto w-full max-w-[800px]">
            {section === "general" && (
              <>
                <Heading title="General" desc="Language, start-up, chat behaviour and shortcuts." />
                <Row title="Language" desc="Interface and answers">
                  <div className="flex items-center gap-2">
                    <Soon />
                    <select className="field w-40" disabled value="en">
                      <option value="en">English</option>
                    </select>
                  </div>
                </Row>
                <Label>Start-up</Label>
                <Row title="Launch at login" desc="Start Prometheus when Windows starts">
                  <div className="flex items-center gap-3">
                    <Soon />
                    <Switch on={false} disabled />
                  </div>
                </Row>
                <Row title="Keep running in tray" desc="Closing the window hides it instead of quitting">
                  <div className="flex items-center gap-3">
                    <Soon />
                    <Switch on={false} disabled />
                  </div>
                </Row>
                <Label>Chat behaviour</Label>
                <Row title="Send with Enter" desc="Enter sends your message. Shift+Enter starts a new line.">
                  <Badge>Always on</Badge>
                </Row>
                <Row title="Thoughts" desc="How a model's thinking is shown above its answer">
                  <Segmented
                    size="sm"
                    value={s.thoughtsOpen ? "open" : "collapsed"}
                    onChange={(v) => onChange({ thoughtsOpen: v === "open" })}
                    options={[
                      { value: "collapsed", label: "Collapsed" },
                      { value: "open", label: "Open" },
                    ]}
                  />
                </Row>
                <Row title="Sound effects" desc="Soft sounds when you send, when an answer is ready, and on errors">
                  <Button variant="ghost" size="sm" icon={<Volume2 size={14} />} onClick={() => preview("done")}>
                    Preview
                  </Button>
                  <Switch label="Sound effects" on={s.sounds !== false} onChange={(v) => onChange({ sounds: v })} />
                </Row>
                <Row title="Companion sounds" desc="Your companion makes its own little sound when it loads a model, searches, writes code, saves a memory or creates something">
                  <Button variant="ghost" size="sm" icon={<Volume2 size={14} />} onClick={() => previewCompanion(companionOf(s.companion).id, "hello")}>
                    Preview
                  </Button>
                  <Switch label="Companion sounds" disabled={s.sounds === false} on={s.sounds !== false && s.companionSounds !== false} onChange={(v) => onChange({ companionSounds: v })} />
                </Row>
                <Label>Keyboard shortcuts</Label>
                <div className="overflow-hidden rounded-card border border-line bg-el">
                  {SHORTCUTS.map(([a, k]) => (
                    <div key={a} className="flex h-11 items-center justify-between border-b border-line px-4 text-[13.5px] last:border-b-0">
                      <span className="text-tx">{a}</span>
                      <span className="flex items-center gap-1">
                        {k.split(" ").map((part, i) => (part === "/" ? <span key={i} className="px-0.5 text-fa">/</span> : <kbd key={i}>{part}</kbd>))}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {section === "appearance" && (
              <>
                <Heading title="Appearance" desc="How Prometheus looks. Changes apply right away." />
                <Label>Mode</Label>
                <div className="grid grid-cols-3 gap-3" role="group" aria-label="Mode">
                  {([
                    ["system", "System", `Follows Windows (now ${systemIsDark() ? "dark" : "light"})`],
                    ["light", "Light", "Bright and quiet"],
                    ["dark", "Dark", "Easy on the eyes"],
                  ] as const).map(([m, label, hint]) => {
                    const on = s.colorMode === m;
                    return (
                      <button key={m} onClick={() => onChange({ colorMode: m })} aria-pressed={on} data-testid={`mode-${m}`} className={card(on)}>
                        <ModePreview mode={m} />
                        <div className="px-3.5 py-2.5">
                          <div className="text-[13.5px] font-semibold text-tx">{label}</div>
                          <div className="mt-0.5 text-[12px] text-mu">{hint}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <Label>Companion and theme</Label>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(86px,1fr))] gap-2.5" role="group" aria-label="Companion">
                  {COMPANIONS.map((c) => {
                    const on = companionOf(s.companion).id === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => onChange({ companion: c.id, customAccent: "" })}
                        aria-pressed={on}
                        title={c.cue}
                        data-testid={`companion-${c.id}`}
                        className={`${card(on)} flex flex-col items-center gap-1.5 px-2 pb-2.5 pt-3`}
                      >
                        <Companion id={c.id} size={64} />
                        <span className={`text-[12.5px] ${on ? "font-semibold text-tx" : "text-mu"}`}>{c.name}</span>
                        <span className="-mt-1 text-[11px] text-fa">{c.theme}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[12.5px] text-mu">Each companion comes with its own theme: its colour tints the accent, backgrounds and lines.</p>
                <Row title="Tint the app" desc="Off keeps neutral grey backgrounds and only colours the accent.">
                  <Switch label="Tint the app" on={s.companionTint !== false} onChange={(v) => onChange({ companionTint: v })} />
                </Row>
                <Row title="Accent colour" desc="Used for selections, icons and focus. Text adjusts for contrast.">
                  <input aria-label="Accent colour" type="color" className="accent-swatch h-8 w-12 cursor-pointer rounded-ctl bg-el" value={s.customAccent || companionOf(s.companion).seed} onChange={(e) => onChange({ customAccent: e.target.value })} />
                  <Button size="sm" variant="secondary" disabled={!s.customAccent} onClick={() => onChange({ customAccent: "" })}>Reset</Button>
                </Row>
                <Label>New chat background</Label>
                <Row title="Show landscape" desc="The welcome scene changes with your companion.">
                  <Switch label="Show landscape" on={s.homeBackground !== false} onChange={(v) => onChange({ homeBackground: v })} />
                </Row>
                <Row title="Opacity">
                  <input type="range" min={0} max={100} disabled={s.homeBackground === false} value={s.backgroundOpacity ?? 35} onChange={(e) => onChange({ backgroundOpacity: Number(e.target.value) })} className="w-44" aria-label="Background opacity" />
                  <span className="w-11 text-right text-[13px] tabular-nums">{s.backgroundOpacity ?? 35}%</span>
                </Row>

                <Label>Motion</Label>
                <Row title="Animations" desc="Gentle movement in menus, messages and your companion. Windows' reduce-motion setting also turns it off.">
                  <Switch label="Animations" on={s.animations !== false} onChange={(v) => onChange({ animations: v })} />
                </Row>

                <CompanionMotionPreview id={s.companion} />
                <Label>Reading size</Label>
                <Row title="Text size" desc="Makes everything bigger or smaller">
                  <input type="range" min={80} max={150} step={5} value={s.zoom} onChange={(e) => onChange({ zoom: Number(e.target.value) })} className="w-44" aria-label="Text size" />
                  <span className="w-11 text-right text-[13px] font-semibold tabular-nums text-tx">{s.zoom}%</span>
                  <Button size="sm" variant="secondary" disabled={s.zoom === 100} onClick={() => onChange({ zoom: 100 })}>
                    Reset
                  </Button>
                </Row>
                <Row title="Reading width" desc="How wide the conversation column is">
                  <Segmented
                    size="sm"
                    value={s.chatWidth}
                    onChange={(v) => onChange({ chatWidth: v })}
                    options={[
                      { value: "narrow", label: "Narrow" },
                      { value: "normal", label: "Normal" },
                      { value: "wide", label: "Wide" },
                    ]}
                  />
                </Row>

                <Label>Fonts</Label>
                <p className="-mt-1 mb-3 text-[12.5px] text-mu">The pixel fonts work in any theme. Pick one for normal text, headings and code.</p>
                {([
                  ["font", "Normal text"],
                  ["headingFont", "Headings"],
                  ["codeFont", "Code"],
                ] as const).map(([key, title]) => (
                  <div key={key} className="mb-4">
                    <div className="mb-2 text-[13px] font-semibold text-tx">{title}</div>
                    <div className="grid grid-cols-4 gap-2">
                      {[["theme", "Theme's own", "inherit"], ...Object.entries(FONTS).map(([f, v]) => [f, v.label, v.css])].map(([f, label, css]) => (
                        <button key={f} onClick={() => onChange({ [key]: f } as Partial<Settings>)} aria-pressed={s[key] === f} className={`${card(s[key] === f)} px-3.5 py-2.5`}>
                          <div className="text-[17px] leading-none text-tx" style={{ fontFamily: css }}>
                            Aa
                          </div>
                          <div className="mt-1.5 truncate text-[11.5px] text-mu">{label}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

              </>
            )}

            {section === "models" && (
              <ModelsSettings
                settings={s}
                models={models}
                ollamaOk={ollamaOk}
                llama={llama}
                intent={modelsIntent}
                onChange={onChange}
                onOpenGetModels={onOpenModels}
                onRecheck={onRecheck}
                onRefreshModels={onRecheck}
              />
            )}

            {section === "personalization" && <Personalization settings={s} onChange={onChange} />}

            {section === "memory" && (
              <>
                <Heading title="Memory" desc="Let Prometheus remember things about you between chats." />
                <Row title="Remember across chats" desc="Facts and preferences you share are kept on this computer">
                  <Switch label="Remember across chats" on={s.memoryEnabled} onChange={(v) => onChange({ memoryEnabled: v })} />
                </Row>
                <Row title="Allow memory with remote models" desc="Only relevant saved facts are sent to the remote model you select. Off by default.">
                  <Switch label="Allow memory with remote models" on={s.memoryAllowRemote} disabled={!s.memoryEnabled} onChange={(v) => onChange({ memoryAllowRemote: v })} />
                </Row>
                <Row title="How memories are saved" desc="Smart: after an answer, your model takes a short note of useful facts (only when you talk about yourself). Basic: only clear sentences like “My name is…”, no extra model work.">
                  <Segmented
                    size="sm"
                    testIdPrefix="memory-learning"
                    value={s.memoryLearning ?? "smart"}
                    options={[{ value: "smart", label: "Smart" }, { value: "basic", label: "Basic" }]}
                    onChange={(v) => onChange({ memoryLearning: v })}
                  />
                </Row>
                <p className="mt-4 text-[13px] leading-relaxed text-mu">Memory is stored on this computer. In any chat you can just say “Remember that…” or “Forget…”. To turn memory off for one chat, right-click the chat in the sidebar and untick “Memory in this chat”.</p>
                <MemoryManager projects={projects} enabled={s.memoryEnabled} />
              </>
            )}

            {section === "tools" && (
              <>
                <Heading title="Tools & Connectors" desc="What models can use besides their own knowledge. External tools require permission." />
                <Label>Tools</Label>
                <div className="overflow-hidden rounded-card border border-line bg-el">
                  {([
                    [<FileText size={17} />, "Files and pictures", "Read the PDFs, Word files, text and pictures you attach to a message", "on"],
                    [<Library size={17} />, "Knowledge", "Quote your collections in Knowledge, with numbered sources", "on"],
                    [<Sparkles size={17} />, "Creations", "Make websites, documents, pictures and small apps you can open and save", "on"],
                  ] as const).map(([icon, title, desc]) => (
                    <div key={title} className="flex min-h-[4.25rem] items-center gap-3.5 border-b border-line px-4 py-3 last:border-b-0" data-testid="tool-row">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-hover text-mu">{icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-semibold text-tx">{title}</div>
                        <div className="text-[13px] text-mu">{desc}</div>
                      </div>
                      <Badge tone="ok">Available</Badge>
                    </div>
                  ))}
                </div>
                <Label>Web search</Label>
                <WebSearchSettings s={s} onChange={onChange} />
                <Row title="Maximum search sources" desc="Fewer sources use less model context.">
                  <select aria-label="Maximum search sources" value={s.webSearchResults ?? 5} onChange={e => onChange({ webSearchResults: Number(e.target.value) })}>
                    {[3, 5, 8].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </Row>
                <Row title="Maximum tools per response" desc="Limit repeat searches and connector actions. Each external action asks first unless you accepted that tool for the session or always.">
                  <select aria-label="Maximum tools per response" value={s.toolMaxCalls ?? 12} onChange={e => onChange({ toolMaxCalls: Number(e.target.value) })}>
                    {[1, 2, 3, 6, 12, 24].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </Row>
                <Row title="Tool time limit" desc="End a slow tool automatically.">
                  <select aria-label="Tool time limit" value={s.toolTimeoutMs ?? 15000} onChange={e => onChange({ toolTimeoutMs: Number(e.target.value) })}>
                    {[10000, 15000, 30000].map(n => <option key={n} value={n}>{n / 1000}s</option>)}
                  </select>
                </Row>
                <Label>Permissions</Label>
                <Row title="Ask before a tool sends anything off this PC" desc="Prometheus asks before sending a search query or running a connector tool, unless you chose Accept for session (until Prometheus closes) or Always accept.">
                  <Badge tone="ok">On</Badge>
                </Row>
                <Row title="Always accepted tools" desc={(s.toolGrants ?? []).length ? "These tools run without asking. Remove one to be asked again." : "None yet. Choose Always accept in a tool request to add one."}>
                  {(s.toolGrants ?? []).length > 0 && <Button size="sm" variant="secondary" onClick={() => onChange({ toolGrants: [] })}>Remove all</Button>}
                </Row>
                {(s.toolGrants ?? []).length > 0 && (
                  <div className="mb-2 flex flex-col gap-1.5" data-testid="tool-grants">
                    {(s.toolGrants ?? []).map(g => (
                      <div key={g.key} className="flex items-center gap-3 rounded-item border border-line px-3.5 py-2">
                        <div className="min-w-0 flex-1 truncate text-[13px] text-tx" title={g.key}>{g.label}</div>
                        <Button size="sm" variant="ghost" aria-label={"Remove " + g.label} onClick={() => onChange({ toolGrants: (s.toolGrants ?? []).filter(x => x.key !== g.key) })}>Remove</Button>
                      </div>
                    ))}
                  </div>
                )}
                <Label>Connectors</Label>
                <ConnectorSettings settings={s} onChange={onChange}/>
              </>
            )}

            {section === "privacy" && (
              <>
                <Heading title="Privacy & Security" desc="Your data stays on this computer unless you use a remote model or approve an external tool." />
                <Row title="Where answers come from" desc="Model inference on this PC stays local. Approved web searches and connector calls can send data to external services.">
                  <PrivacyBadge privacy={privacyOf(null, s.ollamaUrl)} />
                </Row>
                <Row title="Cloud providers" desc="Chats with a cloud model are sent to that provider. Prometheus never moves a chat to the cloud by itself.">
                  {s.providers.filter((p) => p.kind !== "llamacpp").length === 0 ? (
                    <Badge tone="ok">None connected</Badge>
                  ) : (
                    <span className="text-[13px] text-mu" data-testid="cloud-summary">{s.providers.filter((p) => p.kind !== "llamacpp").map((p) => p.name).join(", ")}</span>
                  )}
                </Row>
                <Row title="Before anything leaves this PC" desc="A cloud chat shows a Cloud label at the top and a notice under the message box, before you send.">
                  <Badge tone="ok">Always shown</Badge>
                </Row>
                <Row title="API keys" desc="Kept in the Windows Credential Manager, never in Prometheus' own files">
                  <Badge tone="ok">Protected</Badge>
                </Row>
                <Row title="Creations" desc="Websites and apps made in chats run in a sealed preview with no access to your files or the internet">
                  <Badge tone="ok">Isolated</Badge>
                </Row>
                <Row title="Telemetry" desc="Prometheus sends no usage data. It only contacts GitHub to check for updates, and any provider you connect.">
                  <Badge tone="ok">None</Badge>
                </Row>
              </>
            )}

            {section === "data" && (
              <>
                <Heading title="Data & Storage" desc="What Prometheus keeps on this computer." />
                <Row title="Stored on this computer" desc="Chats, notes, projects and settings live in a local database file">
                  <span className="text-[13px] tabular-nums text-mu" data-testid="data-counts">
                    {counts.chats} chats · {counts.notes} notes · {counts.projects} projects
                  </span>
                </Row>
                <Row title="Export one chat" desc="Open a chat, then More actions under an answer, then Export whole chat">
                  <Badge>In each chat</Badge>
                </Row>
                <Row title="Export everything" desc="Save all chats, notes and projects to one file">
                  <Soon />
                </Row>
                <Row title="Delete everything" desc="Erase all chats, notes, projects and settings from this computer. You will be asked to confirm.">
                  <Soon />
                </Row>
              </>
            )}

            {section === "about" && (
              <>
                <Heading title="About" desc={`Prometheus v${version}`} />
                <Row
                  title={`Prometheus v${version}`}
                  desc={
                    update.kind === "idle"
                      ? "Updates are checked automatically when the app starts."
                      : update.kind === "checking"
                        ? "Checking for updates…"
                        : update.kind === "none"
                          ? "You have the latest version."
                          : update.kind === "available"
                            ? `Version ${update.update.version} is ready to install.`
                            : update.kind === "downloading"
                              ? `Downloading update${update.percent != null ? ` (${update.percent}%)` : "…"}`
                              : update.kind === "installing"
                                ? "Installing. Prometheus will restart by itself."
                                : `Could not check for updates: ${update.message}`
                  }
                >
                  {update.kind === "available" ? (
                    <Button variant="primary" icon={<Download size={15} />} onClick={onInstallUpdate}>
                      Update now
                    </Button>
                  ) : update.kind === "downloading" || update.kind === "installing" || update.kind === "checking" ? (
                    <Spinner size={20} />
                  ) : (
                    <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={onCheckUpdate}>
                      Check for updates
                    </Button>
                  )}
                </Row>
                <Row title="Check for updates at start" desc="Looks for a new version each time Prometheus opens">
                  <Switch label="Check for updates at start" on={s.autoUpdate} onChange={(v) => onChange({ autoUpdate: v })} />
                </Row>
                <p className="mt-4 text-[13px] text-mu">Prometheus runs AI models on your computer with llama.cpp or Ollama. Private by default. Cloud providers are optional and only used when you pick one of their models.</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A tiny drawing of the app in light or dark (or half and half for System). */
function ModePreview({ mode }: { mode: "system" | "light" | "dark" }) {
  const pane = (d: boolean) => (
    <span className="flex h-full flex-1" style={{ background: d ? "#181818" : "#fafafa" }}>
      <span className="h-full w-1/4" style={{ background: d ? "#222222" : "#f1f1f1" }} />
      <span className="flex flex-1 flex-col items-center justify-end gap-1.5 p-2">
        <span className="h-1.5 w-2/3 rounded-pill" style={{ background: d ? "#393939" : "#dedede" }} />
        <span className="h-4 w-4/5 rounded-[4px] border" style={{ borderColor: d ? "#393939" : "#dedede", background: d ? "#282828" : "#ffffff" }} />
      </span>
    </span>
  );
  return (
    <span className="flex h-20 overflow-hidden border-b border-line" aria-hidden>
      {mode === "system" ? (<>{pane(false)}{pane(true)}</>) : pane(mode === "dark")}
    </span>
  );
}

const STYLES: { value: Settings["responseStyle"]; label: string; hint: string }[] = [
  { value: "balanced", label: "Balanced", hint: "Clear answers of a sensible length" },
  { value: "concise", label: "Concise", hint: "Short and to the point" },
  { value: "detailed", label: "Detailed", hint: "Thorough, with explanations and examples" },
];

/** Personalization: what Prometheus calls you, how it answers, and instructions for every chat. */
function Personalization({ settings: s, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const [name, setName] = useState(s.displayName ?? "");
  const [prompt, setPrompt] = useState(s.systemPrompt);
  return (
    <>
      <Heading title="Personalization" desc="Make answers fit you. These are added to every chat, on top of project instructions." />
      <Row title="Display name" desc="What Prometheus calls you">
        <input
          className="field w-60"
          value={name}
          placeholder="Your name"
          aria-label="Display name"
          data-testid="display-name"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() !== (s.displayName ?? "") && onChange({ displayName: name.trim() })}
        />
      </Row>
      <Label>Response preferences</Label>
      <div className="grid grid-cols-3 gap-3" role="group" aria-label="Response preferences">
        {STYLES.map((x) => {
          const on = (s.responseStyle ?? "balanced") === x.value;
          return (
            <button key={x.value} onClick={() => onChange({ responseStyle: x.value })} aria-pressed={on} data-testid={`style-${x.value}`} className={`${card(on)} px-3.5 py-3`}>
              <div className="text-[13.5px] font-semibold text-tx">{x.label}</div>
              <div className="mt-0.5 text-[12px] text-mu">{x.hint}</div>
            </button>
          );
        })}
      </div>
      <Label>Custom instructions</Label>
      <textarea
        className="field min-h-[9rem]"
        data-testid="custom-instructions"
        aria-label="Custom instructions"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onBlur={() => prompt !== s.systemPrompt && onChange({ systemPrompt: prompt })}
      />
      <p className="mt-2 text-[12.5px] text-mu">For example: the languages you speak, your job, or how you like answers laid out.</p>
    </>
  );
}
