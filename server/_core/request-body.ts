/** Reads request bodies, after the limits in security.ts have had their say. */
import { COOKIE_NAME } from "@shared/const";
import { parse as parseCookie } from "cookie";
import express, { type NextFunction, type Request, type Response } from "express";
import { sdk } from "./sdk";

// Only a signed-in photo or video upload may be large. The session signature is
// checked first, so a stranger cannot make the server read a large body.
export const BODY_LIMIT_BYTES = 1 * 1024 * 1024;
export const UPLOAD_BODY_LIMIT_BYTES = 70 * 1024 * 1024; // a 50 MB file grows by a third as base64

const parseSmallJson = express.json({ limit: BODY_LIMIT_BYTES });
const parseUploadJson = express.json({ limit: UPLOAD_BODY_LIMIT_BYTES });
const parseSmallForm = express.urlencoded({ limit: BODY_LIMIT_BYTES, extended: true });

function isUploadRequest(req: Request): boolean {
  return req.method === "POST" && /^\/api\/trpc\/media\.upload\/?$/i.test(req.path);
}

export async function parseBody(req: Request, res: Response, next: NextFunction) {
  if (isUploadRequest(req)) {
    const declared = parseInt(req.headers["content-length"] || "0", 10);
    if (declared > BODY_LIMIT_BYTES || !declared) {
      const cookie = parseCookie(req.headers.cookie || "")[COOKIE_NAME];
      if (!(await sdk.verifySession(cookie))) {
        res.status(401).json({ error: "Sign in to upload." });
        return;
      }
    }
    return parseUploadJson(req, res, next);
  }
  parseSmallJson(req, res, (error?: unknown) => {
    if (error) return next(error);
    parseSmallForm(req, res, next);
  });
}

/** Turns body errors on API paths into short JSON instead of an HTML error page. */
export function apiErrorHandler(error: any, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent || !req.path.toLowerCase().startsWith("/api")) return next(error);
  const status = Number(error?.status ?? error?.statusCode);
  if (status === 413) {
    res.status(413).json({ error: "Request payload too large." });
    return;
  }
  if (status >= 400 && status < 500) {
    res.status(status).json({ error: "Bad request." });
    return;
  }
  console.error("[API] Unhandled error:", error instanceof Error ? error.message : String(error));
  res.status(500).json({ error: "Something went wrong. Please try again." });
}
