import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MAIN_NAV, NAV_GROUPS } from "./nav";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { askedServerFor } from "../pages/SitePage";
import { Go, SITE_PAGES } from "./Go";
import { isPaused, LOCKED_PATHS, SERVER_PAUSED, TRADING_PATHS } from "./pausedPaths";

const app = readFileSync(resolve(import.meta.dirname, "../App.tsx"), "utf8");
const all = [...MAIN_NAV, ...NAV_GROUPS.flatMap((g) => g.items)];

describe("Mission Control navigation", () => {
  // The test runner compiles JSX to React.createElement, which the app's own build doesn't need.
  beforeAll(() => void vi.stubGlobal("React", React));
  afterAll(() => void vi.unstubAllGlobals());

  it("marks exactly the routes App.tsx pauses", () => {
    const paused = [...app.matchAll(/<Route path="([^"]+)" component=\{withLayout\(paused\(/g)].map((m) => m[1]);
    expect(paused.length).toBeGreaterThan(0);
    expect([...LOCKED_PATHS].sort()).toEqual(paused.sort());
    const trading = [...app.matchAll(/<Route path="([^"]+)" component=\{withLayout\(trading\(/g)].map((m) => m[1]);
    expect([...TRADING_PATHS].sort()).toEqual(trading.sort());
  });

  it("opens trading while the compromised contracts stay locked, and can close it again", () => {
    for (const path of TRADING_PATHS) {
      expect(isPaused(path), path).toBe(false);
      expect(isPaused(path, true, true), path).toBe(true);
      expect(isPaused(path, false, true), path).toBe(true);
    }
    for (const path of LOCKED_PATHS) {
      expect(isPaused(path), path).toBe(true);
      expect(isPaused(path, false, true), path).toBe(false);
    }
    expect(isPaused("/dashboard", true, true)).toBe(false);
  });

  it("doesn't link to a page the web server has closed, and links again after the pause", () => {
    const nginx = readFileSync(resolve(import.meta.dirname, "../../../nginx/herobase-incident.conf"), "utf8");
    const closed = /location ~\* \^\/\(\?:([a-z|-]+)\)/.exec(nginx)?.[1].split("|").map((p) => `/${p}`);
    expect([...SERVER_PAUSED].sort()).toEqual(closed?.sort());
    const draw = (href: string, paused: boolean) => renderToStaticMarkup(React.createElement(Router, { ssrPath: "/" }, React.createElement(Go, { href, paused }, "x")));
    for (const href of SERVER_PAUSED) {
      expect(LOCKED_PATHS.has(href), href).toBe(true);
      expect(draw(href, true), href).not.toContain("href");
      expect(draw(href, false), href).toContain(`href="${href}"`);
    }
  });

  it("links only to routes that exist, and never lists one twice", () => {
    for (const { path } of all) expect(app, path).toContain(`<Route path="${path}" component=`);
    expect(new Set(all.map((i) => i.path)).size).toBe(all.length);
  });

  it("leaves no page of the app without a link", () => {
    const routed = [...app.matchAll(/<Route path="([^"]+)" component=\{withLayout\(/g)].map((m) => m[1]);
    // Reached from inside another page: Base staking from Stake, proposal pages from Proposals, Subdomains from the footer.
    const inner = ["/stake/base", "/dao/proposals/create", "/dao/proposals/:id", "/ecosystem"];
    expect(routed.filter((r) => !all.some((i) => i.path === r) && !inner.includes(r))).toEqual([]);
  });

  it("has a route for every page WordPress serves, for when it is down", () => {
    for (const path of SITE_PAGES) expect(app, path).toContain(`<Route path="${path}" component=`);
    const own = [...app.matchAll(/<Route path="([^"]+)" component=\{with\w+\((?:paused\(|trading\()?(\w+)/g)].filter(([, path, page]) => SITE_PAGES.has(path) && page !== "SitePage").map((m) => m[1]);
    // The app keeps its own version of only these: live votes, and the legal text.
    expect(own.sort()).toEqual(["/beta-disclaimer", "/dao", "/disclaimer"]);
  });

  it("asks the server for a WordPress page when the visitor arrives from inside the app", () => {
    expect(askedServerFor("/media", "https://herobase.io/dashboard")).toBe(false);
    expect(askedServerFor("/media", "https://herobase.io/media/?x=1#y")).toBe(true);
    // Unknown counts as asked, so a page can never reload itself in a loop.
    expect(askedServerFor("/media", undefined)).toBe(true);
    expect(askedServerFor("/media", "about:blank")).toBe(false);
  });

  it("draws AI answers only through AiText, with raw HTML and pictures off", () => {
    const src = resolve(import.meta.dirname, "..");
    const users = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test.") && readFileSync(resolve(src, f), "utf8").includes('from "streamdown"'));
    expect(users).toEqual(["mission/AiText.tsx"]);
    const text = readFileSync(resolve(src, users[0]), "utf8");
    expect(text).toContain("rehypePlugins={SAFE}");
    expect(text).toContain("allowedImagePrefixes: []");
    expect(text).not.toMatch(/\.raw\b|rehype-raw/);
  });

  it("ships no example, demo or randomly made figures", () => {
    const src = resolve(import.meta.dirname, "..");
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.|components\/ui\//.test(f));
    for (const f of files) {
      expect(readFileSync(resolve(src, f), "utf8"), f).not.toMatch(/mock(Data|Approvals|[A-Z])|\b(mock|demo) (data|metrics|feed|raffles?)\b/i);
    }
  });

  it("never links to a WordPress page with a link that skips the page load", () => {
    const pages = ["pages/Dashboard.tsx", "pages/Portfolio.tsx", "pages/Stake.tsx", "pages/BuyAndBurn.tsx", "pages/NftCollection.tsx", "components/AppLayout.tsx", "components/IncidentMaintenancePage.tsx"];
    for (const p of pages) {
      const src = readFileSync(resolve(import.meta.dirname, "..", p), "utf8");
      for (const [, path] of src.matchAll(/<Link[^>]*href="([^"]+)"/g)) expect(SITE_PAGES.has(path), `${p} ${path}`).toBe(false);
    }
  });
});
