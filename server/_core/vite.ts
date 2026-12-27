import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      if (isApiPath(url)) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

/** True for /api, /api/*, /trpc and /trpc/* (query string ignored). */
export function isApiPath(url: string): boolean {
  const p = (url || "").split(/[?#]/)[0];
  return p === "/api" || p.startsWith("/api/") || p === "/trpc" || p.startsWith("/trpc/");
}

export function serveStatic(app: Express) {
  const distPath =
    process.env.NODE_ENV === "development"
      ? path.resolve(import.meta.dirname, "../..", "dist", "public")
      : path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  // Serve hashed assets with aggressive caching (1 year)
  app.use("/assets", express.static(path.join(distPath, "assets"), {
    maxAge: "365d",
    immutable: true,
    etag: false,
    lastModified: false,
  }));

  // Serve other static files with moderate caching
  app.use(express.static(distPath, {
    maxAge: "1h",
    etag: true,
  }));

  // Unknown API paths must never fall through to the SPA shell: a 200 text/html
  // makes API clients treat the response as success and then fail on res.json()
  // (red-team P1-4). nginx proxies /api and /trpc to this server.
  app.use("*", (req, res, next) => {
    if (isApiPath(req.originalUrl || req.url || req.path)) {
      res.setHeader("Cache-Control", "no-store");
      res.status(404).json({ error: "Not found" });
      return;
    }
    next();
  });

  // fall through to index.html if the file doesn't exist (no cache for HTML)
  app.use("*", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
