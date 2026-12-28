import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const workflow = readFileSync(resolve(import.meta.dirname, "../.github/workflows/deploy.yml"), "utf8");
const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, "../package.json"), "utf8"));
const PRERENDER = "node scripts/prerender-seo-routes.mjs --shell dist/public/index.html --out dist/public";
const ID = "0123456789abcdef0123456789abcdef";

/** Runs a piece of the workflow with stand-ins for the tools it calls, and returns what it called. */
function run(script: string, args: string[] = [], withPrerender = true) {
  if (withPrerender) {
    mkdirSync(join(dir, "scripts"), { recursive: true });
    writeFileSync(join(dir, "scripts/prerender-seo-routes.mjs"), "");
  }
  const stubs = `set -Eeuo pipefail\npnpm() { echo "pnpm $* id=\${VITE_WALLETCONNECT_PROJECT_ID:-none}"; }\nnode() { echo "node $*"; }\n`;
  const r = spawnSync("bash", ["-s", "--", ...args], { cwd: dir, input: stubs + script, encoding: "utf8", env: { PATH: process.env.PATH } });
  return { status: r.status, lines: r.stdout.trim().split("\n") };
}

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "deploy-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const pick = (re: RegExp) => {
  const found = workflow.match(re)?.[0];
  if (!found) throw new Error(`not in deploy.yml: ${re}`);
  return found;
};
const guardedRollback = `${pick(/build_without_lifecycle_hooks\(\) \{[\s\S]*?\n {10}\}/)}\nbuild_without_lifecycle_hooks\n`;
const lateRollback = pick(/ {10}pnpm exec vite build\n[\s\S]*?--outdir=dist\n/);

describe("deploy workflow builds", () => {
  it("rolls back to the same files a deploy builds, prerendered pages included", () => {
    expect(pkg.scripts.build).toContain(PRERENDER);
    for (const script of [guardedRollback, lateRollback]) {
      const { status, lines } = run(script);
      expect(status).toBe(0);
      expect(lines).toHaveLength(3);
      expect(lines[0]).toMatch(/^pnpm exec vite build/);
      expect(lines[1]).toBe(PRERENDER);
      expect(lines[2]).toMatch(/^pnpm exec esbuild server\/_core\/index\.ts/);
    }
  });

  it("still rolls back to a commit from before the prerender script", () => {
    for (const script of [guardedRollback, lateRollback]) {
      const { status, lines } = run(script, [], false);
      expect(status).toBe(0);
      expect(lines).toHaveLength(2);
    }
  });

  it("gives both builds the WalletConnect project ID, and only a well-formed one", () => {
    const exports = workflow.match(/if \[\[ "\$\{\d:-\}" =~ \^\[0-9a-f\]\{32\}\$ \]\]; then export VITE_WALLETCONNECT_PROJECT_ID="\$\d"; fi/g) ?? [];
    expect(exports).toHaveLength(2);
    const sha = "a".repeat(40);
    const cases = [["deploy", sha, "deploy"], ["rollback", sha]];
    for (const [i, line] of exports.entries()) {
      const before = cases[i].slice(1);
      expect(run(`${line}\npnpm build\n`, [...before, ID]).lines).toEqual([`pnpm build id=${ID}`]);
      for (const bad of [[], ["none"], ["$(id)"], [`${ID}0`]]) expect(run(`${line}\npnpm build\n`, [...before, ...bad]).lines).toEqual(["pnpm build id=none"]);
    }
    expect(workflow).toContain('bash -s -- "$DEPLOY_SHA" "$DEPLOY_OPERATION" "$WALLETCONNECT_PROJECT_ID" <<');
    expect(workflow).toContain('bash -s -- "$ROLLBACK_SHA" "$WALLETCONNECT_PROJECT_ID" <<');
  });
});
