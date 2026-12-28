import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { TRPCError } from "@trpc/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./db")>()),
  getBlogPostBySlug: async (slug: string) => ({ slug, title: slug, status: slug === "live" ? "published" : "draft" }),
}));

import type { TrpcContext } from "./_core/context";
import { apiErrorHandler, parseBody } from "./_core/request-body";
import { isLocalCaller, sanitizeRequestBody, setupSecurity } from "./_core/security";
import { sdk } from "./_core/sdk";
import { isInternalErrorText } from "./_core/trpc";
import { appRouter } from "./routers";

const WALLET = "0x1111111111111111111111111111111111111111";

function caller(role?: "user" | "admin", walletAddress: string | null = null) {
  const user = role
    ? { id: 7, openId: "o", name: "N", email: null, loginMethod: null, role, walletAddress, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }
    : null;
  return appRouter.createCaller({ user, req: { headers: {}, socket: {} }, res: {} } as unknown as TrpcContext);
}

describe("who may publish", () => {
  const url = "https://x.com/a/status/1";
  const adminOnly: Array<[string, (c: ReturnType<typeof caller>) => Promise<unknown>]> = [
    ["blog.all", (c) => c.blog.all()],
    ["blog.create", (c) => c.blog.create({ title: "t", slug: "s", content: "c" })],
    ["blog.update", (c) => c.blog.update({ id: 1, title: "t" })],
    ["blog.generateFromMvs", (c) => c.blog.generateFromMvs({ tweetContent: "t", tweetUrl: url, tweetAuthor: "a" })],
    ["mvs.save", (c) => c.mvs.save({ tweetId: "1", tweetUrl: url, author: "a", authorHandle: "@a", content: "c" })],
    ["influencer.refresh", (c) => c.influencer.refresh()],
    ["influencer.addManual", (c) => c.influencer.addManual({ tweetId: "1", authorUsername: "a", tweetText: "t", tweetUrl: url, category: "press" })],
    ["dao.treasury.record", (c) => c.dao.treasury.record({ chain: "base", tokenSymbol: "HERO", tokenAddress: WALLET, balance: "1" })],
  ];

  it.each(adminOnly)("%s refuses visitors and ordinary accounts", async (_name, run) => {
    // Paused writes answer PRECONDITION_FAILED first while the incident flag is on.
    const refused = expect.stringMatching(/^(FORBIDDEN|PRECONDITION_FAILED)$/);
    await expect(run(caller())).rejects.toMatchObject({ code: refused });
    await expect(run(caller("user", WALLET))).rejects.toMatchObject({ code: refused });
  });

  it("dao.treasury.record stays admin-only when the pause is lifted", async () => {
    vi.stubEnv("HERO_INCIDENT_MAINTENANCE", "false");
    await expect(adminOnly[7][1](caller("user", WALLET))).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.unstubAllEnvs();
  });

  it("shows drafts to admins only", async () => {
    await expect(caller().blog.bySlug({ slug: "draft" })).resolves.toBeUndefined();
    await expect(caller("user").blog.bySlug({ slug: "draft" })).resolves.toBeUndefined();
    await expect(caller("admin").blog.bySlug({ slug: "draft" })).resolves.toMatchObject({ status: "draft" });
    await expect(caller().blog.bySlug({ slug: "live" })).resolves.toMatchObject({ status: "published" });
  });

  it("refuses links that are not https", async () => {
    await expect(caller("admin").influencer.addManual({ tweetId: "1", authorUsername: "a", tweetText: "t", tweetUrl: "javascript:alert(1)", category: "press" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("only writes swap history for the account's own wallet", async () => {
    vi.stubEnv("HERO_INCIDENT_MAINTENANCE", "false");
    const swap = { walletAddress: WALLET, tokenInAddress: WALLET, tokenInSymbol: "HERO", tokenOutAddress: WALLET, tokenOutSymbol: "PLS", amountIn: "1", amountOut: "1" };
    await expect(caller("user").swap.record(swap)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(caller("user", "0x2222222222222222222222222222222222222222").swap.record(swap)).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.unstubAllEnvs();
  });
});

describe("text filter", () => {
  const clean = (body: Record<string, unknown>) => {
    const req = { body } as any;
    sanitizeRequestBody(req, {} as any, () => {});
    return req.body;
  };

  it("leaves passwords and file contents exactly as sent", () => {
    const body = { password: ` a&b<c>"d'on1=x `, fileBase64: "iVBOR/onAB==" };
    expect(clean({ ...body })).toEqual(body);
  });

  it("keeps ordinary punctuation and contract text", () => {
    expect(clean({ message: `What's "HERO" & is <5% ok? contract=0xabc` }).message).toBe(`What's "HERO" & is <5% ok? contract=0xabc`);
  });

  it("still removes script tags, handlers and javascript: links", () => {
    const out = clean({ a: `<script>x()</script>hi`, b: `<img src=x onerror=steal()>`, c: "javascript:alert(1)" });
    expect(out.a).toBe("hi");
    expect(out.b).not.toMatch(/onerror/);
    expect(out.c).not.toMatch(/javascript:/);
  });
});

describe("error text", () => {
  it("hides unexpected failures and database text, keeps deliberate messages", () => {
    expect(isInternalErrorText(new TRPCError({ code: "INTERNAL_SERVER_ERROR", cause: new Error("connect 10.0.0.1") }))).toBe(true);
    expect(isInternalErrorText(new TRPCError({ code: "PRECONDITION_FAILED", message: "Failed query: insert into users" }))).toBe(true);
    expect(isInternalErrorText(new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Spin failed, please try again." }))).toBe(false);
    expect(isInternalErrorText(new TRPCError({ code: "FORBIDDEN", message: "Not yours" }))).toBe(false);
  });
});

describe("local caller", () => {
  const req = (headers: Record<string, string>, remoteAddress = "127.0.0.1") => ({ headers, socket: { remoteAddress } }) as any;

  it("is decided by the connection, never by a header", () => {
    expect(isLocalCaller(req({}))).toBe(true);
    expect(isLocalCaller(req({ "cf-ray": "x", "cf-connecting-ip": "127.0.0.1" }))).toBe(false);
    expect(isLocalCaller(req({ "x-forwarded-for": "127.0.0.1" }))).toBe(false);
    expect(isLocalCaller(req({}, "203.0.113.9"))).toBe(false);
  });
});

describe("request limits over HTTP", () => {
  let server: Server;
  let base = "";
  let handled = 0;
  let nextIp = 1;

  beforeAll(async () => {
    vi.stubEnv("NODE_ENV", "production");
    const app = express();
    setupSecurity(app, parseBody);
    app.use((req, res) => {
      handled++;
      res.json({ size: JSON.stringify(req.body ?? null).length });
    });
    app.use(apiErrorHandler);
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await new Promise((resolve) => server.close(resolve));
  });

  function visitor(cookie = "", agent = "Mozilla/5.0") {
    const ip = `203.0.113.${nextIp++}`;
    return (method: string, path: string, body?: unknown) =>
      fetch(base + path, {
        method,
        headers: {
          "cf-ray": "test", "cf-connecting-ip": ip, origin: "https://herobase.io", "user-agent": agent,
          "content-type": "application/json", "x-csrf-token": "t", cookie: `csrf_token=t${cookie}`,
        },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
      });
  }

  it("does not count reads against the write limit", async () => {
    const go = visitor();
    const reads = await Promise.all(Array.from({ length: 30 }, () => go("GET", "/api/trpc/system.health")));
    expect(reads.map((r) => r.status)).toEqual(Array(30).fill(200));
  });

  it("does not count built files, but still limits everything else", async () => {
    const go = visitor();
    const files = await Promise.all(Array.from({ length: 220 }, (_, i) => go("GET", `/assets/part-${i}.js`)));
    expect(files.every((r) => r.status === 200)).toBe(true);
    const pages = await Promise.all(Array.from({ length: 210 }, () => go("GET", "/dashboard")));
    expect(pages.filter((r) => r.status === 429)).toHaveLength(10);
  });

  it("limits writes and AI chat, whatever the letter case of the path", async () => {
    for (const path of ["/api/trpc/ai.chat", "/API/TRPC/ai.chat"]) {
      const go = visitor();
      const codes: number[] = [];
      for (let i = 0; i < 12; i++) codes.push((await go("POST", path, { json: { message: "hi" } })).status);
      expect(codes).toEqual([...Array(10).fill(200), 429, 429]);
    }
  });

  it("refuses a batch of costly calls", async () => {
    const go = visitor();
    const before = handled;
    expect((await go("POST", "/api/trpc/ai.chat,ai.chat?batch=1", {})).status).toBe(400);
    expect((await go("POST", "/api/trpc/ai.chat%2Cai.chat?batch=1", {})).status).toBe(400);
    expect(handled).toBe(before);
  });

  it("refuses large and deeply nested bodies with short JSON", async () => {
    const go = visitor();
    const large = await go("POST", "/api/anything", { a: "x".repeat(1_100_000) });
    expect(large.status).toBe(413);
    expect(await large.json()).toEqual({ error: "Request payload too large." });
    const deep = await go("POST", "/api/trpc/ai.chat", `{"json":${"[".repeat(50_000)}${"]".repeat(50_000)}}`);
    expect(deep.status).toBe(400);
  });

  it("reads a large upload only for a signed-in account", async () => {
    vi.spyOn(sdk, "verifySession").mockImplementation(async (cookie) => (cookie === "good" ? { openId: "o", appId: "a", name: "n" } : null));
    const body = { json: { fileBase64: "A".repeat(3_000_000) } };
    expect((await visitor()("POST", "/api/trpc/media.upload", body)).status).toBe(401);
    const ok = await visitor("; app_session_id=good")("POST", "/api/trpc/media.upload", body);
    expect(ok.status).toBe(200);
    expect((await ok.json()).size).toBeGreaterThan(3_000_000);
  });

  it("never blocks a monitor for reading pages, or a page address holding a wallet", async () => {
    const go = visitor("", "curl/8.5.0");
    for (let i = 0; i < 8; i++) expect((await go("GET", `/portfolio?address=${WALLET}`)).status).toBe(200);
  });
});
