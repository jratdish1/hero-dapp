import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const lists: Record<string, Record<string, string>> = Object.fromEntries(
  readdirSync(path.join(root, "client/public/i18n")).map((f) => [f.replace(".json", ""), JSON.parse(read(`client/public/i18n/${f}`))]),
);

/** Just enough of a page for site.js: elements, text, attributes and a change watcher we fire by hand. */
class Item {
  parentElement: Item | null = null;
  childNodes: Item[] = [];
  attrs: Record<string, string> = {};
  constructor(public nodeType: 1 | 3, public tag = "", public nodeValue = "") {}
  add(...kids: Item[]) {
    for (const k of kids) k.parentElement = this;
    this.childNodes.push(...kids);
    return this;
  }
  get isConnected(): boolean {
    return this.tag === "html" || !!this.parentElement?.isConnected;
  }
  near(step: number): Item | null {
    const all = this.parentElement?.childNodes ?? [];
    return all[all.indexOf(this) + step] ?? null;
  }
  get previousSibling() {
    return this.near(-1);
  }
  get nextSibling() {
    return this.near(1);
  }
  hasAttribute = (n: string) => n in this.attrs;
  getAttribute = (n: string) => this.attrs[n] ?? null;
  setAttribute = (n: string, v: string) => void (this.attrs[n] = v);
  closest(sel: string): Item | null {
    const hit = sel.split(",").some((s) => (s === "[translate=no]" ? this.attrs.translate === "no" : s === ".notranslate" ? this.attrs.class === "notranslate" : s === this.tag));
    return hit ? this : (this.parentElement?.closest(sel) ?? null);
  }
  get textContent(): string {
    return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((c) => c.textContent).join("");
  }
}
const text = (v: string) => new Item(3, "", v);
const el = (tag: string, attrs: Record<string, string> = {}, ...kids: (Item | string)[]) => {
  const e = new Item(1, tag);
  e.attrs = attrs;
  return e.add(...kids.map((k) => (typeof k === "string" ? text(k) : k)));
};

let online = true;
async function open(lang: string | null, ...body: Item[]) {
  const html = Object.assign(el("html", {}, el("body", {}, ...body)), { dataset: {}, classList: { toggle() {} }, lang: "" });
  let seen: (r: unknown[]) => void = () => {};
  const on: Record<string, (e: unknown) => void> = {};
  const store = new Map(lang ? [["hero-lang", lang]] : []);
  const asked: string[] = [];
  const window: { heroSite?: { lang: string } } = {};
  vm.runInNewContext(read("client/public/site.js"), {
    window, URL, setTimeout, clearTimeout,
    document: {
      documentElement: html, body: null, currentScript: { src: "https://herobase.io/site.js?ver=7" },
      querySelectorAll: () => [], addEventListener: (k: string, fn: (e: unknown) => void, first?: boolean) => {
        if (k === "change") expect(first, "must run before React sees the change").toBe(true);
        on[k] = fn;
      },
      createTreeWalker: (top: Item) => {
        const flat = (n: Item): Item[] => [n, ...n.childNodes.flatMap(flat)];
        const all = flat(top);
        let i = 0;
        return { nextNode: () => all[++i] ?? null };
      },
    },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    addEventListener: (k: string, fn: (e: unknown) => void) => (on[k] = fn),
    MutationObserver: class {
      constructor(fn: (r: unknown[]) => void) {
        seen = fn;
      }
      observe() {}
      disconnect() {}
    },
    fetch: async (url: URL) => {
      asked.push(String(url));
      const list = lists[url.pathname.replace(/^\/i18n\/|\.json$/g, "")];
      return { ok: online && !!list, json: async () => ({ ...list }) };
    },
  });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  await settle();
  const pick = async (to: string) => {
    on.change({ target: { matches: () => true, value: to } });
    expect(window.heroSite!.lang).toBe(to); // at once: React puts the list back if this waits
    await settle();
  };
  return { html, asked, store, pick, site: window.heroSite!, change: (r: object) => seen([r]) };
}

describe("site.js languages", () => {
  it("offers only the languages that have a word list, the same ones in WordPress", async () => {
    const page = await open(null);
    const offered = Object.keys((page.site as unknown as { LANGS: object }).LANGS);
    expect(offered.sort()).toEqual(["en", ...Object.keys(lists)].sort());
    const php = read("wordpress/herobase/inc/blocks.php").match(/HERO_LANGS = array\(([^;]*)\)/)![1];
    expect(Array.from(php.matchAll(/'([a-z]{2})' =>/g), (m) => m[1]).sort()).toEqual(offered);
    expect(page.asked).toEqual([]);
  });

  it("translates text and labels, asks for the same version, and goes back to English untouched", async () => {
    const h = el("h1", {}, "Dashboard");
    const b = el("button", { "aria-label": "Close", title: "Refresh" }, "  Close\n ");
    const page = await open("es", h, b);
    expect(page.asked).toEqual(["https://herobase.io/i18n/es.json?ver=7"]);
    expect([h.textContent, b.textContent, b.attrs["aria-label"], b.attrs.title, page.html.lang]).toEqual(["Panel", "  Cerrar\n ", "Cerrar", "Actualizar", "es"]);
    await page.pick("de");
    expect([h.textContent, b.attrs["aria-label"]]).toEqual(["Dashboard", "Schließen"]);
    await page.pick("en");
    expect([h.textContent, b.textContent, b.attrs["aria-label"], page.html.lang, page.store.get("hero-lang")]).toEqual(["Dashboard", "  Close\n ", "Close", "en", "en"]);
  });

  it("reads a sentence React splits into pieces as one, and keeps its numbers and names", async () => {
    const p = el("p", {}, "Balance ", "12,345.67");
    const q = el("p", {}, "The ", "PulseChain", " pools didn’t answer. They’ll be tried again in ", "30", " seconds.");
    const fee = el("td", {}, "12% at first, falling to 6% over 90 days");
    const page = await open("es", p, q, fee);
    expect(p.textContent).toBe("Saldo 12,345.67");
    expect(q.textContent).toBe("Los pools de PulseChain no respondieron. Se intentará otra vez en 30 segundos.");
    expect(fee.textContent).toBe("12% al principio, baja hasta 6% en 90 días");
    // German puts the days first.
    await page.pick("de");
    expect(fee.textContent).toBe("Anfangs 12%, sinkt über 90 Tage auf 6%");
    // React changes one piece: only the new number shows up in the sentence.
    p.childNodes[1].nodeValue = "1";
    page.change({ type: "characterData", target: p.childNodes[1] });
    expect(p.textContent).toBe("Guthaben 1");
  });

  it("translates what is added later, and what is left when part of a sentence goes away", async () => {
    const box = el("div", {}, "2.15M HERO in your wallets", ". 2.85M more makes you a General.");
    const page = await open("fr", box);
    expect(box.textContent).toBe("2.15M HERO dans vos portefeuilles. Encore 2.85M pour devenir Général.");
    const [first, second] = box.childNodes;
    box.childNodes = [first];
    page.change({ type: "childList", target: box, addedNodes: [], removedNodes: [second], previousSibling: first, nextSibling: null });
    expect(box.textContent).toBe("2.15M HERO dans vos portefeuilles");
    const late = el("p", {}, "No wallet connected");
    box.add(late);
    page.change({ type: "childList", target: box, addedNodes: [late], removedNodes: [], previousSibling: first, nextSibling: null });
    expect(late.textContent).toBe("Aucun portefeuille connecté");
  });

  it("leaves addresses, code, other people’s words and unknown text alone", async () => {
    const kept = [
      el("code", {}, "Close"), el("p", { translate: "no" }, "Close"), el("div", { class: "notranslate" }, el("h3", {}, "Close")), el("script", {}, "Close"), el("textarea", {}, "Close"),
      el("p", {}, "0x1111222233334444555566667777888899990000"), el("p", {}, "A sentence of ours that nobody on the team has translated yet."), el("b", {}, "constructor"),
    ];
    const before = kept.map((k) => k.textContent);
    await open("es", ...kept);
    expect(kept.map((k) => k.textContent)).toEqual(before);
  });

  it("isn’t slowed down by long text made to nearly fit our phrases", async () => {
    const nasty = Object.keys(lists.es).filter((k) => k.includes("{}")).map((k) => el("p", {}, `${`${k.replaceAll("{}", "a").replaceAll("#", "1")} `.repeat(40)}!`));
    const start = performance.now();
    await open("es", ...nasty);
    expect(performance.now() - start).toBeLessThan(1500); // minutes, before the quick check came first
  });

  it("stays in English when the word list doesn’t load or the saved choice is nonsense", async () => {
    const h = el("h1", {}, "Close");
    const page = await open("__proto__", h);
    expect([h.textContent, page.site.lang, page.asked.length]).toEqual(["Close", "en", 0]);
    online = false;
    const lost = await open("es", h).finally(() => (online = true));
    expect([h.textContent, lost.site.lang, lost.html.lang, lost.asked.length, lost.store.get("hero-lang")]).toEqual(["Close", "en", "en", 1, "es"]);
  });
});

describe("word lists", () => {
  const slots = (s: string) => (s.match(/#\d?|\{\d?\}/g) ?? []).map((x) => x[0]).sort().join("");

  it("cover the same phrases in every language", () => {
    const keys = Object.keys(lists.es).sort();
    expect(keys.length).toBeGreaterThan(1600);
    for (const [lang, list] of Object.entries(lists)) expect(Object.keys(list).sort(), lang).toEqual(keys);
  });

  it("keep every number and name, and hold words only", () => {
    const drops = ["{} of these {} to go now"]; // needs/need has no word of its own in the other languages
    for (const [lang, list] of Object.entries(lists))
      for (const [en, to] of Object.entries(list)) {
        expect(to.trim(), `${lang}: ${en}`).not.toBe("");
        if (!drops.includes(en)) expect(slots(to), `${lang}: ${en}`).toBe(slots(en));
        expect(`${en}${to}`, `${lang}: ${en}`).not.toMatch(/<[a-z/!]|javascript:|https?:\/\//i);
      }
  });

  it("never change an address, a site name or a token name", () => {
    const names = /\b(?:revoke\.cash|Revoke\.cash|rhinofi\.win|rhino\.fi|HERO|VETS|DAI|PulseX|Aerodrome|Uniswap|SquirrelSwap|TruFarms|Emit Farm|DexScreener|PulseScan|VIC Foundation|WalletConnect|MetaMask)\b/g;
    for (const [lang, list] of Object.entries(lists))
      for (const [en, to] of Object.entries(list)) for (const name of new Set(en.match(names) ?? [])) expect(to, `${lang}: ${en}`).toContain(name);
  });

  it("say in every language that funds must not be sent", () => {
    const no = { es: /^No envíes/, fr: /^N’envoyez/, de: /^Sende kein/, pt: /^Não envie/ } as Record<string, RegExp>;
    for (const [lang, list] of Object.entries(lists)) expect(list["Do not send funds, tokens or NFTs to these addresses. HERO Cards minting is paused while contracts migrate."], lang).toMatch(no[lang]);
  });
});
