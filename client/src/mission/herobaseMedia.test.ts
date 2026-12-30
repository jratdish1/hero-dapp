import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const hasPhp = spawnSync("php", ["-v"], { encoding: "utf8" }).status === 0;

describe("herobase.io legacy /media page", () => {
  it("adds one self-hosted media file and does not rewrite the mounted app", () => {
    const plugin = read("wordpress/mu-plugins/vets-herobase-media.php");
    expect(plugin.match(/<source /g)?.length).toBe(1);
    expect(plugin).toContain("/hero-explainer-edited.mp4");
    expect(plugin).not.toContain("MutationObserver");
    expect(plugin).not.toContain("'wp_footer'");
  });

  it("uses the same community-upload wording in WordPress and the current production app patch", () => {
    const plugin = read("wordpress/mu-plugins/vets-herobase-media.php");
    const patch = read("wordpress/tests/legacy-media-app.patch");
    const wording = "Videos and songs are available above. This section is for content shared by the HERO community.";
    expect(plugin).toContain(wording);
    expect(patch).toContain("+              " + wording);
    expect(patch).toContain('Community uploads</h3>');
    const check = spawnSync("git", ["apply", "--numstat", "wordpress/tests/legacy-media-app.patch"], { cwd: root, encoding: "utf8" });
    expect(check.status).toBe(0);
    expect(check.stdout.trim()).toBe("2\t2\tclient/src/pages/MediaHub.tsx");
  });

  it.skipIf(!hasPhp)("renders the served HTML only on the legacy HERO media page", () => {
    for (const f of ["wordpress/mu-plugins/vets-herobase-media.php", "wordpress/tests/herobase-media-test.php"]) {
      const lint = spawnSync("php", ["-l", path.join(root, f)], { encoding: "utf8" });
      expect(lint.status, lint.stdout + lint.stderr).toBe(0);
    }
    const run = spawnSync("php", [path.join(root, "wordpress/tests/herobase-media-test.php")], { encoding: "utf8" });
    expect(run.status, run.stdout + run.stderr).toBe(0);
    expect(run.stdout).toContain("PASS:");
  });
});


const baseCommit = "34b9c25355417c118eee45a44c06f56086486913";
const productionCommit = "694de32256c6de85b589b809dfe3fb08e41b35a7";
const mediaFile = "client/src/pages/MediaHub.tsx";
const patchFile = path.join(root, "wordpress/tests/legacy-media-app.patch");
const baseBlob = "b22fd228aa027f54b50ada49dbdbccf9962c7450";
const productionBlob = "e04ec3ebe21553d8c7269519a789f37c932ddb37";

function git(args: string[]): Buffer {
  const result = spawnSync("git", args, { cwd: root, maxBuffer: 10 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("git " + args.join(" ") + ": " + result.stderr.toString());
  return result.stdout;
}
function blobHash(content: Buffer): string {
  return createHash("sha1").update("blob " + content.length + "\0").update(content).digest("hex");
}
function applyPatch(original: Buffer): Buffer {
  const dir = mkdtempSync(path.join(os.tmpdir(), "herobase-media-"));
  try {
    const file = path.join(dir, mediaFile);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, original);
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) };
    delete (env as Record<string, string | undefined>).GIT_DIR;
    delete (env as Record<string, string | undefined>).GIT_WORK_TREE;
    for (const args of [["apply", "--check", patchFile], ["apply", patchFile]]) {
      const result = spawnSync("git", args, { cwd: dir, env, encoding: "utf8" });
      if (result.status !== 0) throw new Error("git " + args.join(" ") + ": " + (result.stderr || result.error));
    }
    return readFileSync(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function hasCommit(commit: string): boolean {
  return spawnSync("git", ["cat-file", "-e", commit + "^{commit}"], { cwd: root }).status === 0;
}

describe("production app commit for /media", () => {
  it("applies the patch to the verified MediaHub source from 34b9c253, even in a shallow checkout", () => {
    // This fixture is the complete file; its Git blob hash proves it is the deployed source.
    const original = readFileSync(path.join(root, "wordpress/tests/fixtures/MediaHub-34b9c253.tsx.fixture"));
    expect(blobHash(original)).toBe(baseBlob);
    const patched = applyPatch(original);
    expect(blobHash(patched)).toBe(productionBlob);
    expect(patched.toString("utf8")).toContain(">Community uploads</h3>");
    expect(patched.toString("utf8")).not.toContain(">No content yet</h3>");
  });

  it("proves the pinned production commit differs from 34b9c253 only by the patch", (ctx) => {
    const missing = [baseCommit, productionCommit].filter((c) => !hasCommit(c));
    if (missing.length) {
      const reason = "Git history unavailable (possibly a shallow checkout): missing " + missing.join(", ")
        + ". Fetch these commits to compare the complete trees. The verified source-file patch test still runs.";
      if (process.env.HEROBASE_REQUIRE_PRODUCTION_COMMITS === "1") throw new Error(reason);
      console.warn("SKIP: " + reason);
      ctx.skip(reason);
      return;
    }
    const raw = git(["cat-file", "commit", productionCommit]).toString("utf8");
    const parents = raw.split("\n\n")[0].split("\n").filter((l) => l.startsWith("parent "));
    expect(parents).toEqual(["parent " + baseCommit]);
    const original = git(["show", baseCommit + ":" + mediaFile]);
    expect(blobHash(original)).toBe(baseBlob);
    const expected = blobHash(applyPatch(original));
    const before = git(["ls-tree", "-r", "-z", baseCommit]).toString("utf8").split("\0").filter(Boolean);
    const after = git(["ls-tree", "-r", "-z", productionCommit]).toString("utf8").split("\0").filter(Boolean);
    const wanted = before.map((entry) => {
      const tab = entry.indexOf("\t");
      return entry.slice(tab + 1) === mediaFile ? "100644 blob " + expected + entry.slice(tab) : entry;
    });
    expect(after).toEqual(wanted);
  });
});
