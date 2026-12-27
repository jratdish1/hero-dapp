import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { csrfHeaders, getCsrfToken } from "./csrf";

describe("the write token", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is read from its own cookie only", () => {
    expect(getCsrfToken("a=1; csrf_token=abc; b=2")).toBe("abc");
    expect(getCsrfToken("not_csrf_token=abc")).toBeNull();
    expect(getCsrfToken("")).toBeNull();
  });

  it("is fetched first when the page has none, and not fetched twice", async () => {
    const doc = { cookie: "" };
    const read = vi.fn(async () => void (doc.cookie = "csrf_token=new"));
    vi.stubGlobal("document", doc);
    vi.stubGlobal("fetch", read);
    expect(await csrfHeaders()).toEqual({ "X-CSRF-Token": "new" });
    expect(await csrfHeaders()).toEqual({ "X-CSRF-Token": "new" });
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("goes with the operator sign-in, which doesn't use the shared API client", () => {
    const page = readFileSync(resolve(import.meta.dirname, "../pages/LoginPage.tsx"), "utf8");
    expect(page).toMatch(/headers: \{[^}]*\.\.\.\(await csrfHeaders\(\)\)/);
  });
});
