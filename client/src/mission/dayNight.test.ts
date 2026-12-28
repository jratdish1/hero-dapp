import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const script = read("client/public/site.js");

/** The names and values in one CSS rule. */
const palette = (file: string, rule: string) => {
  const css = read(file);
  const at = css.indexOf(rule);
  expect(at, `${rule} in ${file}`).toBeGreaterThan(-1);
  const body = css.slice(at + rule.length, css.indexOf("}", at));
  return Object.fromEntries(Array.from(body.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm), (m) => [m[1], m[2]]));
};

/** Runs site.js against a stand-in page. */
function page(saved: string | null, storage: "works" | "blocked" = "works") {
  const on: Record<string, (e: unknown) => void> = {};
  const store = new Map(saved ? [["hero-mode", saved]] : []);
  const classes = new Set<string>();
  const button = { pressed: "", setAttribute: (_: string, v: string) => (button.pressed = v) };
  const html = { dataset: {} as Record<string, string>, classList: { toggle: (c: string, yes: boolean) => (yes ? classes.add(c) : classes.delete(c)) } };
  const blocked = () => {
    throw new Error("blocked");
  };
  const window: { heroSite?: { mode: string; subscribe: (fn: () => void) => () => void } } = {};
  vm.runInNewContext(script, {
    MutationObserver: class {},
    window,
    URL,
    document: { documentElement: html, currentScript: { src: "https://herobase.io/site.js" }, querySelectorAll: () => [button], addEventListener: (k: string, fn: (e: unknown) => void) => (on[k] = fn) },
    localStorage: storage === "blocked" ? { getItem: blocked, setItem: blocked } : { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    addEventListener: (k: string, fn: (e: unknown) => void) => (on[k] = fn),
  });
  const click = (hit = true) => on.click({ target: { closest: () => (hit ? button : null) } });
  return { html, classes, button, store, on, click, site: window.heroSite! };
}

describe("day and night", () => {
  it("starts at night, and with anything odd in storage", () => {
    for (const saved of [null, "night", "dark", "<b>"]) {
      const p = page(saved);
      expect(p.html.dataset.mode).toBe("night");
      expect(p.classes.has("dark")).toBe(true);
    }
  });

  it("switches, remembers and tells the app", () => {
    const p = page(null);
    let told = 0;
    const stop = p.site.subscribe(() => told++);
    p.click(false);
    expect(p.html.dataset.mode).toBe("night");
    p.click();
    expect([p.html.dataset.mode, p.classes.has("dark"), p.button.pressed, p.store.get("hero-mode"), told]).toEqual(["day", false, "true", "day", 1]);
    stop();
    p.click();
    expect([p.html.dataset.mode, p.button.pressed, p.store.get("hero-mode"), told]).toEqual(["night", "false", "night", 1]);
    expect(page("day").html.dataset.mode).toBe("day");
  });

  it("follows another tab, and still works when storage is blocked", () => {
    const p = page(null);
    p.on.storage({ key: "something-else", newValue: "day" });
    expect(p.html.dataset.mode).toBe("night");
    p.on.storage({ key: "hero-mode", newValue: "day" });
    expect(p.html.dataset.mode).toBe("day");
    const b = page(null, "blocked");
    b.click();
    b.on.pageshow({ persisted: true });
    expect(b.html.dataset.mode).toBe("day");
  });

  it("loads before anything is drawn, in the app and in WordPress", () => {
    const html = read("client/index.html");
    expect(html).toMatch(/<script src="\/site\.js"><\/script>/);
    expect(html.indexOf('src="/site.js"')).toBeLessThan(html.indexOf("<body"));
    expect(read("wordpress/herobase/functions.php")).toMatch(/wp_enqueue_script\( 'hero-site'.*'in_footer' => false/);
  });

  it("uses the same two palettes in the app and in WordPress", () => {
    const app = "client/src/index.css";
    const wp = "wordpress/herobase/assets/css/theme.css";
    const day = palette(app, ':root[data-mode="day"] {');
    const wpDay = palette(wp, ':root[data-mode="day"] {');
    for (const name of ["--bg", "--panel", "--lift", "--deep", "--bone", "--dim", "--gold-type", "--teal", "--teal-fill", "--down", "--warn", "--warn-fill", "--alert", "--alert-type"]) expect(wpDay[name], name).toBe(day[name]);
    const night = palette(app, ".dark {");
    const wpNight = palette(wp, ":root {");
    for (const name of ["--bg", "--panel", "--lift", "--deep", "--ink", "--bone", "--dim", "--gold", "--gold-hi", "--gold-type", "--teal", "--teal-fill", "--down", "--warn", "--warn-fill", "--alert", "--alert-type"]) expect(wpNight[name], name).toBe(night[name]);
  });

  it("has no color in the page shell that ignores the switch", () => {
    for (const f of ["client/index.html", "scripts/prerender-seo-routes.mjs"]) expect(read(f).match(/(?:color|background):\s*#[0-9a-f]{3,8}/gi), f).toBeNull();
  });

  it("keeps every text color readable in both palettes", () => {
    const night = palette("client/src/index.css", ".dark {");
    const day = { ...night, ...palette("client/src/index.css", ':root[data-mode="day"] {') };
    const hex = (p: Record<string, string>, name: string): string => {
      const v = p[name];
      return v.startsWith("var(") ? hex(p, v.slice(4, -1)) : v;
    };
    const lum = (h: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    for (const [label, p] of Object.entries({ night, day })) {
      for (const ground of ["--bg", "--panel", "--lift", "--deep"])
        for (const text of ["--bone", "--dim", "--gold-type", "--teal", "--up", "--down", "--warn"])
          expect(ratio(hex(p, text), hex(p, ground)), `${label}: ${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      for (const fill of ["--gold", "--gold-hi", "--teal-fill", "--warn-fill"]) expect(ratio(hex(p, "--ink"), hex(p, fill)), `${label}: --ink on ${fill}`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(hex(p, "--alert-type"), hex(p, "--alert")), `${label}: alert`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
