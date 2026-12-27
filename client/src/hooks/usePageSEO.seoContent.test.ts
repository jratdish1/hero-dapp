import { describe, expect, it } from "vitest";
import { normalizeRoutePath, removeStaleSeoContent } from "./usePageSEO";

/** Minimal stand-in for the prerendered #hero-seo-content element (node test env, no DOM). */
function fakeDoc(dataRoute: string | null) {
  const state = { removed: false };
  const el =
    dataRoute === undefined
      ? null
      : {
          getAttribute: (name: string) => (name === "data-route" ? dataRoute : null),
          remove: () => {
            state.removed = true;
          },
        };
  const doc = {
    title: "",
    getElementById: (id: string) => (id === "hero-seo-content" && !state.removed ? el : null),
    querySelector: (sel: string) => (sel === "#hero-seo-content" && !state.removed ? el : null),
  };
  return { doc: doc as unknown as Document, state, present: el !== null };
}

function missingDoc() {
  return {
    title: "",
    getElementById: () => null,
    querySelector: () => null,
  } as unknown as Document;
}

describe("removeStaleSeoContent (prerendered #hero-seo-content on SPA navigation)", () => {
  it("keeps the summary when the pathname matches data-route", () => {
    const { doc, state } = fakeDoc("/stake");
    expect(removeStaleSeoContent("/stake", doc)).toBe(false);
    expect(state.removed).toBe(false);
  });

  it("keeps the summary when only a trailing slash differs", () => {
    const a = fakeDoc("/stake");
    expect(removeStaleSeoContent("/stake/", a.doc)).toBe(false);
    expect(a.state.removed).toBe(false);
    const b = fakeDoc("/dao/proposals/");
    expect(removeStaleSeoContent("/dao/proposals", b.doc)).toBe(false);
    expect(b.state.removed).toBe(false);
    const c = fakeDoc("/");
    expect(removeStaleSeoContent("/", c.doc)).toBe(false);
    expect(c.state.removed).toBe(false);
  });

  it("removes the summary after navigating to a different route", () => {
    for (const next of ["/", "/burn", "/stake/base", "/dao/proposals"]) {
      const { doc, state } = fakeDoc("/stake");
      expect(removeStaleSeoContent(next, doc)).toBe(true);
      expect(state.removed).toBe(true);
    }
  });

  it("removes a summary that has no data-route", () => {
    const { doc, state } = fakeDoc(null);
    expect(removeStaleSeoContent("/stake", doc)).toBe(true);
    expect(state.removed).toBe(true);
  });

  it("handles a missing element cleanly", () => {
    expect(() => removeStaleSeoContent("/burn", missingDoc())).not.toThrow();
    expect(removeStaleSeoContent("/burn", missingDoc())).toBe(false);
    // a document without getElementById falls back to querySelector
    const onlyQuery = { title: "", querySelector: () => null } as unknown as Document;
    expect(removeStaleSeoContent("/burn", onlyQuery)).toBe(false);
  });

  it("normalizes trailing slashes, query strings and hashes", () => {
    expect(normalizeRoutePath("/stake/")).toBe("/stake");
    expect(normalizeRoutePath("/stake///")).toBe("/stake");
    expect(normalizeRoutePath("/")).toBe("/");
    expect(normalizeRoutePath("")).toBe("/");
    expect(normalizeRoutePath("/burn?x=1#top")).toBe("/burn");
  });
});
