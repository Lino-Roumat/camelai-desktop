import type { ToolDefinition } from "./toolCore";

export interface BrowserPage { url:string; title:string; revision:number; loading:boolean }
export interface BrowserBounds { x:number; y:number; width:number; height:number }
export interface BrowserText { title:string; text:string }

// This mirrors the native check for friendly errors. The Rust check is authoritative.
export function normalizeBrowserAddress(value:string):string {
  const input=value.trim();
  if(!input || input.length>4096) throw Error("Enter a website address.");
  const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(input)?input:"https://"+input);
  const h=url.hostname.toLowerCase();
  if(url.protocol!=="https:"||url.username||url.password||!h.includes(".")||h.endsWith(".")||
    /^\d+(?:\.\d+){3}$/.test(h)||h.startsWith("[")||[".localhost",".local",".internal",".home.arpa"].some(s=>h.endsWith(s)))
    throw Error("Only public HTTPS websites are supported.");
  return url.href;
}
export function displayBrowserAddress(value:string):string {
  try {const u=new URL(value);return u.origin+u.pathname;}catch{return "the current website";}
}
export function sameBrowserPage(a:BrowserPage|null,b:BrowserPage|null) {
  return !!a && !!b && !a.loading && !b.loading && a.url===b.url && a.revision===b.revision;
}
/** Page access is remembered per website, never for every site at once. */
export function pageGrant(url:string) {
  let site=url;
  try { const u=new URL(url); site=u.protocol==="file:"?"local files":u.host||u.protocol; } catch { /* keep raw */ }
  return {key:"browser_read_page@"+site,label:"Read pages on "+site};
}
export function browserPageTool(page:BrowserPage,remote:boolean,read:(p:BrowserPage,signal:AbortSignal)=>Promise<BrowserText>):ToolDefinition {
  return {
    name:"browser_read_page",
    description:"Read the current open browser page only when the user asks about it. Returns rendered page text, not passwords or form input values. No arguments.",
    schema:{type:"object",properties:{},additionalProperties:false},
    risk:"sensitive",
    grant:pageGrant(page.url),
    validate:args=>{if(Object.keys(args).length)throw Error("Page reading accepts no arguments.");return {};},
    approval:()=> "Read text from "+displayBrowserAddress(page.url)+"?\n\nVisible information may be private. Page text will be sent to "+(remote?"your selected remote AI provider":"your local AI model")+". Password fields, form values and cookies are not collected. The model's answer is saved in this chat.",
    execute:async(_args,signal)=>{
      if(signal.aborted)throw Error("Page reading cancelled.");
      const data=await read(page,signal);
      if(signal.aborted)throw Error("Page reading cancelled.");
      return {text:JSON.stringify({url:displayBrowserAddress(page.url),title:data.title.slice(0,180),text:data.text.slice(0,6000)})};
    }
  };
}
