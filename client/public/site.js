/**
 * Day/night and language for the whole site. The React app and the WordPress pages both load this one
 * file, so a choice made on one shows up on the other. wordpress/build.mjs copies it into the theme.
 * It runs before the page draws, or a day-mode visitor would see a dark flash on every page.
 *
 * Language: the page is always built in English. For any other language this file loads i18n/<code>.json,
 * swaps the words in place and keeps watching for new ones. Anything missing from the file stays in
 * English. wordpress/README.md says how the word lists work.
 */
(() => {
  const LANGS = { en: "English", es: "Español", fr: "Français", de: "Deutsch", pt: "Português" };
  const root = document.documentElement;
  const here = document.currentScript.src;
  const listeners = new Set();
  // Storage can be blocked. Then a choice lasts for this page only.
  const load = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* keep going without it */
    }
  };
  const site = {
    LANGS,
    mode: "night",
    lang: "en",
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  window.heroSite = site;

  /** Sets the WordPress controls. In the app React draws its own from the same values. */
  const changed = () => {
    for (const b of document.querySelectorAll("button[data-site-mode]")) b.setAttribute("aria-pressed", String(site.mode === "day"));
    for (const s of document.querySelectorAll("select[data-site-lang]")) s.value = site.lang;
    for (const fn of listeners) fn();
  };

  /* ---- day and night ---- */
  const showMode = (mode) => {
    site.mode = mode === "day" ? "day" : "night";
    root.dataset.mode = site.mode;
    root.classList.toggle("dark", site.mode === "night");
    changed();
  };

  /* ---- language ---- */
  const ATTRS = ["aria-label", "title", "placeholder", "alt"];
  const SKIP = "script,style,noscript,code,pre,textarea,[translate=no],.notranslate";
  const NUMBER = /\d+(?:[.,]\d+)*/g;
  const plainly = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const seen = new WeakMap(); // text node or element -> what it said in English, and what we wrote
  let words = null; // null while the page is in English
  let patterns = [];
  let done = new Map();

  const use = (list) => {
    words = list;
    done = new Map();
    const letters = (k) => k.replace(/[^a-z]/gi, "").length;
    patterns = Object.keys(list ?? {})
      .filter((k) => k.includes("{}"))
      .sort((a, b) => letters(b) - letters(a)) // the most telling ones first
      .map((k) => {
        // "{} of {}" fits half of all English sentences, so ones like it only take short names and amounts.
        const slot = k[0] === "{" && letters(k) < 8 ? "(\\S+(?: \\S+){0,2})" : "(.+?)";
        const slots = k.match(/\{\}|#/g);
        const parts = k.split(/\{\}|#/);
        // A slot right after a word, as in "in your wallets{}", is an ending the page may leave out.
        const at = (p, i) => (!slots[i] ? "" : slots[i] === "#" ? `(${NUMBER.source})` : i && /\S$/.test(p) ? "(.*?)" : slot);
        return [new RegExp(`^${parts.map((p, i) => plainly(p) + at(p, i)).join("")}$`), slots, list[k], parts];
      });
  };

  /** Are the fixed words there, in order? Checked first, because the full match is slow on long text that nearly fits. */
  const mayFit = (text, parts) => {
    const last = parts[parts.length - 1];
    let at = 0;
    for (const p of parts) {
      at = text.indexOf(p, at);
      if (at < 0) return false;
      at += p.length;
    }
    return text.startsWith(parts[0]) && text.endsWith(last);
  };
  /** Puts the numbers and names back. In the word lists #2 or {2} means the second one, for languages with another order. */
  const fill = (to, numbers, names) => {
    let a = 0;
    let b = 0;
    return to.replace(/#(\d)?|\{(\d)?\}/g, (slot, i, j) => (slot[0] === "#" ? numbers[i ? i - 1 : a++] : names[j ? j - 1 : b++]) ?? "");
  };
  /** One phrase. In the word lists # stands for a number and {} for a name or amount the page fills in. */
  const say = (text) => {
    if (!words || !/[a-z]{2}/i.test(text)) return text;
    const known = done.get(text);
    if (known !== undefined) return known;
    const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    const plain = core.replace(/\s+/g, " ");
    let out = words[plain];
    if (out === undefined) {
      const to = words[plain.replace(NUMBER, "#")];
      if (to !== undefined) out = fill(to, plain.match(NUMBER) ?? [], []);
    }
    // No phrase with a blank in it is longer than 160 letters, so a longer text is somebody else's.
    if (out === undefined && plain.length < 400) {
      for (const [re, slots, to, parts] of patterns) {
        const m = mayFit(plain, parts) && re.exec(plain);
        if (!m) continue;
        const got = m.slice(1);
        out = fill(to, got.filter((_, i) => slots[i] === "#"), got.filter((_, i) => slots[i] !== "#").map(say));
        break;
      }
    }
    out = out === undefined ? text : before + out + after;
    if (done.size > 4000) done.clear(); // prices tick all day
    done.set(text, out);
    return out;
  };

  /** What a node says in English. If it no longer says what we wrote, the page changed it. */
  const english = (node, key, now) => {
    const was = seen.get(node)?.[key];
    return was && was.out === now ? was.src : now;
  };
  const note = (node, key, src, out) => {
    const all = seen.get(node) ?? {};
    all[key] = { src, out };
    seen.set(node, all);
  };

  /** React splits "You have {n} left" into three text nodes. They're read together and written into the first. */
  const doText = (node) => {
    if (!node.parentElement || node.parentElement.closest(SKIP)) return;
    while (node.previousSibling?.nodeType === 3) node = node.previousSibling;
    const run = [];
    for (let n = node; n?.nodeType === 3; n = n.nextSibling) run.push(n);
    const parts = run.map((n) => english(n, "text", n.nodeValue));
    const whole = parts.join("");
    const to = say(whole);
    run.forEach((n, i) => {
      const out = to === whole ? parts[i] : i ? "" : to;
      note(n, "text", parts[i], out);
      if (n.nodeValue !== out) n.nodeValue = out;
    });
  };
  const doAttr = (el, name) => {
    const now = el.getAttribute(name);
    if (!now || el.closest("[translate=no],.notranslate")) return;
    const src = english(el, name, now);
    const out = say(src);
    note(el, name, src, out);
    if (now !== out) el.setAttribute(name, out);
  };
  const doTree = (top) => {
    if (top.nodeType === 3) return doText(top);
    if (top.nodeType !== 1) return;
    const walk = document.createTreeWalker(top, 5); // elements and text
    for (let n = top; n; n = walk.nextNode()) {
      if (n.nodeType === 3) {
        if (n.previousSibling?.nodeType !== 3) doText(n);
      } else for (const a of ATTRS) if (n.hasAttribute(a)) doAttr(n, a);
    }
  };
  const watch = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "attributes") doAttr(r.target, r.attributeName);
      else if (r.type === "characterData") {
        if (r.target.isConnected && r.target.nodeValue !== seen.get(r.target)?.text?.out) doText(r.target);
      } else {
        for (const n of r.addedNodes) if (n.isConnected) doTree(n);
        // Part of a sentence went away, so what's left of it reads differently.
        if (Array.from(r.removedNodes).some((n) => n.nodeType === 3)) for (const n of [r.previousSibling, r.nextSibling]) if (n?.nodeType === 3 && n.isConnected) doText(n);
      }
    }
  });

  const lists = {};
  /** The page stays hidden for a moment so nobody sees it flip from English, but never for long. */
  const showLang = async (code) => {
    site.lang = Object.hasOwn(LANGS, code) ? code : "en";
    changed();
    const lang = site.lang;
    if (lang !== "en" && !lists[lang]) {
      if (!document.body) root.dataset.waiting = "";
      const timer = setTimeout(() => delete root.dataset.waiting, 1500);
      const url = new URL(`i18n/${lang}.json`, here);
      url.search = new URL(here).search; // the same version as this file
      const list = await fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      clearTimeout(timer);
      if (list) lists[lang] = Object.setPrototypeOf(list, null); // a token called "constructor" isn't a phrase
      if (site.lang !== lang) return; // they picked another one meanwhile
      if (!list) {
        // It didn't load, so the page is in English and says so. The next page tries again.
        site.lang = "en";
        changed();
      }
    }
    root.lang = site.lang;
    watch.disconnect();
    use(lang === "en" ? null : (lists[lang] ?? null));
    doTree(root);
    if (words) watch.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    delete root.dataset.waiting;
  };

  showMode(load("hero-mode"));
  if (load("hero-lang")) showLang(load("hero-lang"));

  document.addEventListener("click", (e) => {
    if (!e.target.closest?.("button[data-site-mode]")) return;
    const mode = site.mode === "day" ? "night" : "day";
    save("hero-mode", mode);
    showMode(mode);
  });
  // First in line (the last argument), because React puts a list back to its old choice once it has seen the event.
  document.addEventListener(
    "change",
    (e) => {
      if (!e.target.matches?.("select[data-site-lang]")) return;
      save("hero-lang", e.target.value);
      showLang(e.target.value);
    },
    true,
  );
  // Another tab changed it.
  addEventListener("storage", (e) => {
    if (e.key === "hero-mode") showMode(e.newValue);
    if (e.key === "hero-lang") showLang(e.newValue);
  });
  // The Back button can bring up a page saved before the change.
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    showMode(load("hero-mode") ?? site.mode);
    const lang = load("hero-lang") ?? site.lang;
    if (lang !== site.lang) showLang(lang);
  });
  document.addEventListener("DOMContentLoaded", changed);
})();
