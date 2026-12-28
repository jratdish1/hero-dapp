import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SERVER_PAUSED } from "./pausedPaths";

const root = path.resolve(import.meta.dirname, "../../..");
const theme = path.join(root, "wordpress/herobase");
const read = (f: string) => readFileSync(path.join(theme, f), "utf8");

describe("WordPress theme", () => {
  it("carries the same facts, styles and art as the app", () => {
    expect(execFileSync(process.execPath, [path.join(root, "wordpress/build.mjs"), "--check"], { encoding: "utf8" })).toContain("PASS");
  }, 60_000);

  it("only links to pages that exist", () => {
    const pages = read("inc/pages.php");
    const own = new Set(Array.from(pages.matchAll(/^\t\tarray\( '(\/[a-z-]*)', /gm), (m) => m[1]));
    expect(own.size).toBe(16);
    const app = new Set(Array.from(readFileSync(path.join(root, "client/src/App.tsx"), "utf8").matchAll(/path="(\/[a-z/-]*)"/g), (m) => m[1]));
    const all = pages + read("patterns/header.php") + read("inc/facts.json");
    const links = new Set(Array.from(all.matchAll(/['"](\/[a-z][a-z/-]*)['"]/g), (m) => m[1]));
    expect(links.size).toBeGreaterThan(25);
    expect(Array.from(links).filter((l) => !own.has(l) && !app.has(l))).toEqual([]);
  });

  it("doesn't carry over the old site's made-up figures or flagged addresses", () => {
    const pages = read("inc/pages.php") + read("inc/facts.json");
    for (const bad of ["348,321", "99.7%", "1,247", "$45,200", "47/100", "221.14", "152.97", "0x5e6f", "9mm.pro", "dextop.pro", "https://rhino.fi", "trufarms.com", "bridge.base.org"]) expect(pages).not.toContain(bad);
  });

  it("knows which app pages the web server closes during the pause, and links every page from the footer", () => {
    const facts = JSON.parse(read("inc/facts.json"));
    expect(facts.closed.sort()).toEqual([...SERVER_PAUSED].sort());
    const footer = read("patterns/footer.php") + JSON.stringify(facts.footer) + read("patterns/header.php");
    for (const [, path] of read("inc/pages.php").matchAll(/^\t\tarray\( '(\/[a-z-]+)', /gm)) expect(footer, path).toMatch(new RegExp(`['"]${path}['"]`));
  });

  it("does nothing when a theme file is opened on its own", () => {
    const files = readdirSync(theme, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".php"));
    expect(files.length).toBeGreaterThan(8);
    expect(files.filter((f) => !/defined\( 'ABSPATH' \) \|\| exit;/.test(read(f)))).toEqual([]);
  });

  it("never takes the coin script's address or a copied address from the page, where anyone who can write a post can put one", () => {
    const view = read("assets/js/view.js");
    expect(view.match(/\bimport\(([^)]*)\)/g)).toEqual(["import(coinCode)"]);
    expect(view).toContain("const coinCode = document.currentScript?.dataset.coin;");
    expect(view).not.toMatch(/createElement\("script"\)|innerHTML|insertAdjacentHTML|\beval\(/);
    expect(read("inc/blocks.php")).not.toContain("data-module");
    // Same for the Copy buttons: only addresses the server listed.
    expect(view).toContain("if (!b || !heroAddresses.has(b.dataset.copy)) return;");
    expect(view).toContain("document.currentScript?.dataset.addresses");
  });
});
