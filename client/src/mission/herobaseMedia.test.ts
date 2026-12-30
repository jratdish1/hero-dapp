import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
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
