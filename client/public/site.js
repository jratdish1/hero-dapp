/**
 * The day/night switch for the whole site. The React app and the WordPress pages both load this one
 * file, so a choice made on one shows up on the other. wordpress/build.mjs copies it into the theme.
 * It runs before the page draws, or a day-mode visitor would see a dark flash on every page.
 */
(() => {
  const root = document.documentElement;
  const listeners = new Set();
  // Storage can be blocked. Then the choice lasts for this page only.
  const load = () => {
    try {
      return localStorage.getItem("hero-mode");
    } catch {
      return null;
    }
  };
  const show = (mode) => {
    site.mode = mode === "day" ? "day" : "night";
    root.dataset.mode = site.mode;
    root.classList.toggle("dark", site.mode === "night");
    changed();
  };
  // The WordPress button. In the app React draws its own from the same value.
  const changed = () => {
    for (const b of document.querySelectorAll("button[data-site-mode]")) b.setAttribute("aria-pressed", String(site.mode === "day"));
    for (const fn of listeners) fn();
  };
  const site = {
    mode: "night",
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  window.heroSite = site;
  show(load());

  document.addEventListener("click", (e) => {
    if (!e.target.closest?.("button[data-site-mode]")) return;
    const mode = site.mode === "day" ? "night" : "day";
    try {
      localStorage.setItem("hero-mode", mode);
    } catch {
      /* keep going without it */
    }
    show(mode);
  });
  // Another tab changed it.
  addEventListener("storage", (e) => {
    if (e.key === "hero-mode") show(e.newValue);
  });
  // The Back button can bring up a page saved before the change.
  addEventListener("pageshow", (e) => {
    if (e.persisted) show(load() ?? site.mode);
  });
  document.addEventListener("DOMContentLoaded", changed);
})();
