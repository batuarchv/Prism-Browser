// Talks to Prism through what Prism itself offers (no private APIs):
// - live tabs and spaces through its AppleScript dictionary ("list tabs", "activate tab", "list spaces")
// - actions through prism:// links (open, search, space, beam)
// - bookmarks and history read from Prism's own library file, read-only
import { open, showHUD } from "@raycast/api";
import { runAppleScript } from "@raycast/utils";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export type Tab = { tabId: number; title: string; url: string; space: string; active: boolean };
export type Bookmark = { id: string; title: string; url: string; folder: string; favorite: boolean };
export type Visit = { url: string; title?: string; visits?: number; visitedAt?: number };

const LIBRARY = join(homedir(), "Library", "Application Support", "Prism", "library.json");

// AppleScript records come back as text; ask Prism for JSON-friendly fields line by line instead.
export async function listTabs(): Promise<Tab[]> {
  const out = await runAppleScript(
    `tell application "Prism"
  set rows to {}
  repeat with t in (list tabs)
    set end of rows to ((tab id of t) as text) & tab & (title of t) & tab & (URL of t) & tab & (space of t) & tab & ((active of t) as text)
  end repeat
  set AppleScript's text item delimiters to linefeed
  return rows as text
end tell`,
  );
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [id, title, url, space, active] = line.split("\t");
      return { tabId: Number(id), title, url, space, active: active === "true" };
    });
}

export async function activateTab(id: number) {
  await runAppleScript(`tell application "Prism"
  activate
  activate tab ${Number(id)}
end tell`);
}

export async function listSpaces(): Promise<string[]> {
  const out = await runAppleScript(`tell application "Prism"
  set AppleScript's text item delimiters to linefeed
  return (list spaces) as text
end tell`);
  return out.split("\n").filter(Boolean);
}

async function library(): Promise<{ bookmarks?: Bookmark[]; history?: Visit[] }> {
  try {
    return JSON.parse(await readFile(LIBRARY, "utf8"));
  } catch {
    return {};
  }
}
export async function bookmarks(): Promise<Bookmark[]> {
  return ((await library()).bookmarks || []).filter((b) => /^https?:/.test(b.url));
}
export async function history(): Promise<Visit[]> {
  return ((await library()).history || []).filter((h) => /^https?:/.test(h.url)).sort((a, b) => (b.visitedAt || 0) - (a.visitedAt || 0));
}

export async function openInPrism(url: string) {
  await open(`prism://open?url=${encodeURIComponent(url)}`);
}
export async function searchInPrism(text: string) {
  await open(`prism://search?q=${encodeURIComponent(text)}`);
}
export async function showSpace(name: string) {
  await open(`prism://space?name=${encodeURIComponent(name)}`);
  await showHUD(`Prism · ${name}`);
}
export const domain = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
