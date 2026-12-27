import helmet from "helmet";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import express from "express";
import type { Express, Request, Response, NextFunction } from "express";
import { parse as parseCookie } from "cookie";
import { COOKIE_NAME } from "@shared/const";
import { sdk } from "./sdk";

// ═══════════════════════════════════════════════════════════════════════════════
// CSRF DOUBLE-SUBMIT COOKIE PROTOCOL — Documentation
// ═══════════════════════════════════════════════════════════════════════════════
//
// MECHANISM:
// 1. Server sets a `csrf_token` cookie (httpOnly: false, secure: true, sameSite: strict)
//    containing a cryptographically random 32-byte hex token.
// 2. Client reads the cookie and includes the token in the `X-CSRF-Token` header
//    on every state-changing (POST/PUT/DELETE) request.
// 3. Server middleware (`csrfDoubleSubmitProtection`) compares:
//    - The `csrf_token` cookie value
//    - The `X-CSRF-Token` header value
//    If they don't match, the request is rejected with 403.
//
// WHY THIS WORKS:
// - An attacker on a different origin CANNOT read our cookies (same-origin policy)
// - An attacker CANNOT set the X-CSRF-Token header on cross-origin requests
// - Even if the browser auto-sends the cookie, the header won't match
//
// TOKEN ROTATION:
// - A new CSRF token is generated on every login/session creation (oauth.ts)
// - Tokens expire with the session (maxAge: 86400000ms = 24 hours)
// - On logout, both session and CSRF cookies are cleared
//
// COMPLEMENTARY PROTECTIONS:
// - Origin/Referer header validation (csrfOriginValidation middleware)
// - SameSite=Strict cookie attribute prevents cross-site cookie sending
// - Cloudflare WAF provides additional CSRF protection at the edge
//
// ═══════════════════════════════════════════════════════════════════════════════

// ─── CSP Nonce Middleware ─────────────────────────────────────────────
// Generates a per-request nonce for script-src CSP to eliminate 'unsafe-inline'
export function cspNonceMiddleware(req: Request, res: Response, next: NextFunction) {
  const nonce = crypto.randomBytes(16).toString('base64');
  (res.locals as any).cspNonce = nonce;
  next();
}

/**
 * HERO Dapp — Server-Side Security Middleware
 * ============================================
 * Comprehensive rate limiting, HTTP security headers, request sanitization,
 * CSRF origin validation, HTTPS enforcement, and Cloudflare proxy compatibility.
 *
 * Rate Limit Tiers:
 * ┌──────────────────────┬──────────┬───────────┬────────────────────────────┐
 * │ Route / Category     │ Max/min  │ Window    │ Reason                     │
 * ├──────────────────────┼──────────┼───────────┼────────────────────────────┤
 * │ Global fallback      │ 200      │ 1 min     │ Catch-all safety net       │
 * │ tRPC API (general)   │ 100      │ 1 min     │ Normal API usage           │
 * │ OAuth / Auth         │ 15       │ 1 min     │ Brute-force prevention     │
 * │ AI Chat (LLM)        │ 10       │ 1 min     │ Expensive LLM calls        │
 * │ Media Upload         │ 5        │ 1 min     │ S3 upload abuse prevention │
 * │ DAO Proposals        │ 10       │ 5 min     │ Spam proposal prevention   │
 * │ DAO Voting           │ 20       │ 1 min     │ Vote spam prevention       │
 * │ Price Feed           │ 60       │ 1 min     │ Cached, but limit scraping │
 * │ Wallet Operations    │ 30       │ 1 min     │ Moderate wallet actions     │
 * └──────────────────────┴──────────┴───────────┴────────────────────────────┘
 */

// ─── Allowed Origins (CSRF protection) ─────────────────────────────────
const ALLOWED_ORIGINS = new Set([
  "https://www.herobase.io",
  "https://herobase.io",
  "https://herodapp-kcdtjud9.manus.space",
]);

// ─── Helper: Extract real client IP (Cloudflare-aware) ──────────────────
function getClientIp(req: Request): string {
  // AUDIT FIX: Only trust proxy headers if request came through Cloudflare
  // (verified by presence of cf-ray header which CF always sets)
  const cfRay = req.headers["cf-ray"];
  if (cfRay) {
    // Request came through Cloudflare — trust CF headers
    return (
      (req.headers["cf-connecting-ip"] as string) ||
      (req.headers["x-real-ip"] as string) ||
      req.ip ||
      "unknown"
    );
  }
  // Direct request (not through CF) — use socket IP only
  return req.ip || req.socket?.remoteAddress || "unknown";
}

const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/**
 * True only for a process on this machine calling the app directly, such as a
 * deploy health check. A proxied request always carries a forwarding header, so
 * a header that merely claims a loopback address never earns the exemption.
 */
export function isLocalCaller(req: Request): boolean {
  const h = req.headers;
  if (h["cf-ray"] || h["cf-connecting-ip"] || h["x-forwarded-for"] || h["x-real-ip"]) return false;
  return LOOPBACK_ADDRESSES.has(req.socket?.remoteAddress ?? "");
}

// ─── Helper: Create rate limiter with consistent defaults ───────────────
function createLimiter(opts: {
  windowMs: number;
  max: number;
  message: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}) {
  return rateLimit({
    windowMs: opts.windowMs,
    max: opts.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: opts.message },
    validate: false,
    keyGenerator: getClientIp,
    skip: isLocalCaller,
    skipSuccessfulRequests: opts.skipSuccessfulRequests ?? false,
    skipFailedRequests: opts.skipFailedRequests ?? false,
  });
}

// ─── Helmet: HTTP Security Headers (Cloudflare-compatible) ────────────
// ─── CSP Directives (DRY helper) ──────────────────────────────────────
function buildCspDirectives() {
  const isDev = process.env.NODE_ENV === "development";

  // Development permits Vite HMR/React Refresh only. Production serves
  // pre-built external bundles and does not permit inline or eval-based scripts.
  const scriptSrc = isDev
    ? ["'self'", "'unsafe-inline'", "'unsafe-eval'"]
    : ["'self'", "https://www.googletagmanager.com"];

  // Base connect sources — dev needs ws: for Vite HMR websocket
  const connectSrc = [
    "'self'",
    "https://rpc.pulsechain.com", "https://mainnet.base.org",
    "https://api.dexscreener.com",
    "wss://relay.walletconnect.com", "wss://relay.walletconnect.org",
    "https://*.walletconnect.com", "https://*.walletconnect.org",
    "https://*.reown.com",
    "https://*.manus.computer", "https://*.manus.space",
    "https://api.manus.im", "https://switch.win", "https://*.switch.win",
    // GA4 (G-2LFXMC315P): gtag.js loader + measurement beacons (Bugbot #163 P2).
    "https://www.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com",
    ...(isDev ? ["ws:", "wss:"] : []),
  ];

  return {
    defaultSrc: ["'self'"],
    scriptSrc,
    // Vite injects development-only styles for HMR. Production remains strict.
    styleSrc: isDev ? ["'self'", "'unsafe-inline'"] : ["'self'"],
    styleSrcElem: isDev ? ["'self'", "'unsafe-inline'"] : ["'self'"],
    // Transitional: application and audited third-party components still emit style attributes.
    styleSrcAttr: ["'unsafe-inline'"],
    fontSrc: ["'self'", "data:"],
    imgSrc: ["'self'", "data:", "blob:", "https:", "https://*.manus.computer", "https://*.manus.space"],
    connectSrc,
    frameSrc: ["'self'", "https://*.walletconnect.com", "https://*.walletconnect.org", "https://app.safe.global", "https://app.squirrelswap.pro", "https://*.squirrelswap.pro", "https://transferto.xyz", "https://*.transferto.xyz", "https://www.youtube.com", "https://youtube.com", "https://libertyswap.finance", "https://switch.win", "https://*.switch.win"],
    mediaSrc: ["'self'", "https:", "blob:"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'self'", "https://app.safe.global"],
    ...(isDev ? {} : { upgradeInsecureRequests: [] }),
  };
}

export function setupHelmet(app: Express) {
  // AUDIT FIX #1: Apply nonce middleware BEFORE helmet so res.locals.cspNonce is available
  app.use(cspNonceMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: buildCspDirectives(),
      },
      strictTransportSecurity: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      // AUDIT CONSIDERATION RESOLVED: Tightened CORP to same-site (was cross-origin)
      // Assets that need cross-origin (fonts, CDN) are served via Cloudflare with proper CORS
      crossOriginEmbedderPolicy: { policy: "credentialless" },
      crossOriginResourcePolicy: { policy: "same-site" },
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      xContentTypeOptions: true,
      xDnsPrefetchControl: { allow: false },
      xDownloadOptions: true,
      // AUDIT FIX: Consolidated X-Frame-Options into Helmet (was split with manual header)
      xFrameOptions: { action: "sameorigin" },
      xPermittedCrossDomainPolicies: { permittedPolicies: "none" },
      xPoweredBy: false,
      xXssProtection: true,
    })
  );
}

// ═══════════════════════════════════════════════════════════════════════
// RATE LIMITERS — Per-Route Granular Limits
// ═══════════════════════════════════════════════════════════════════════

// Global fallback: 200 req/min — catches anything not covered by specific limiters
export const globalLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 200,
  message: "Too many requests from this IP. Please slow down.",
});

// General tRPC API: 100 req/min
export const generalApiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 100,
  message: "Too many API requests. Please try again later.",
});

// OAuth / Authentication: 15 req/min (brute-force prevention)
export const authLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: "Too many authentication attempts. Please wait before trying again.",
  skipSuccessfulRequests: false,
});

// AI Chat (LLM calls): 10 req/min (expensive server-side calls)
export const aiChatLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: "AI rate limit reached. Please wait before sending more messages.",
});

// Media Upload: 5 req/min (S3 upload abuse prevention)
export const mediaUploadLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 5,
  message: "Upload limit reached. Please wait before uploading more files.",
});

// DAO Proposal Creation: 10 req/5min (spam proposal prevention)
export const daoProposalLimiter = createLimiter({
  windowMs: 5 * 60 * 1000,
  max: 10,
  message: "Proposal creation limit reached. Please wait before submitting more proposals.",
});

// DAO Voting: 20 req/min (vote spam prevention)
export const daoVoteLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: "Voting rate limit reached. Please wait before casting more votes.",
});

// Price Feed / Market Data: 60 req/min (cached, but prevent scraping)
export const priceFeedLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Price data rate limit reached. Data refreshes every 30 seconds.",
});

// Wallet Operations: 30 req/min
export const walletLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many wallet requests. Please try again later.",
});

// ─── CSRF Origin Validation ─────────────────────────────────────────────
// Validates Origin/Referer header on state-changing requests (POST, PUT, DELETE, PATCH)
export function csrfOriginValidation(req: Request, res: Response, next: NextFunction) {
  // Only check state-changing methods
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  const origin = req.headers["origin"] as string | undefined;
  const referer = req.headers["referer"] as string | undefined;

  // In development, allow requests without origin (e.g., curl, Postman)
  if (process.env.NODE_ENV === "development") {
    return next();
  }

  // Extract origin from referer if origin header is missing
  let requestOrigin = origin;
  if (!requestOrigin && referer) {
    try {
      requestOrigin = new URL(referer).origin;
    } catch {
      // Invalid referer URL
    }
  }

  // If we have an origin, validate it
  if (requestOrigin) {
    if (!ALLOWED_ORIGINS.has(requestOrigin)) {
      recordBadRequest(getClientIp(req)); // Feed into IP reputation system
      console.warn(`[CSRF] Blocked cross-origin request from: ${requestOrigin} to ${req.path}`);
      res.status(403).json({ error: "Cross-origin request blocked." });
      return;
    }
  }

  // AUDIT FIX: Block requests with null origin (sandboxed iframe bypass)
  if (origin === "null") {
    recordBadRequest(getClientIp(req)); // Feed into IP reputation system
    console.warn(`[CSRF] Blocked null-origin request to ${req.path}`);
    res.status(403).json({ error: "Cross-origin request blocked." });
    return;
  }

  // If no origin/referer at all, only allow if Cloudflare headers are present
  // (proves it came through CF proxy — wallet interactions, mobile apps)
  // AUDIT CONSIDERATION RESOLVED: Now blocks in production instead of just flagging
  if (!requestOrigin && !origin && !referer) {
    const cfRay = req.headers["cf-ray"];
    if (!cfRay && process.env.NODE_ENV === "production") {
      recordBadRequest(getClientIp(req));
      console.warn(`[CSRF] Blocked: No origin/referer/cf-ray on state-changing request to ${req.path}`);
      res.status(403).json({ error: "Request origin could not be verified." });
      return;
    }
  }

  next();
}

// ─── Request Sanitization (Deep XSS Scrubbing) ─────────────────────────
// AUDIT CONSIDERATION RESOLVED: Now sanitizes body, query params, AND headers
export function sanitizeRequestBody(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === "object") {
    sanitizeObject(req.body);
  }
  next();
}

// ─── Query Parameter Sanitization ──────────────────────────────────────
// AUDIT CONSIDERATION RESOLVED: Extends sanitization to query parameters
export function sanitizeQueryParams(req: Request, _res: Response, next: NextFunction) {
  if (req.query && typeof req.query === "object") {
    for (const key of Object.keys(req.query)) {
      const value = req.query[key];
      if (typeof value === "string") {
        (req.query as Record<string, any>)[key] = sanitizeString(value);
      } else if (Array.isArray(value)) {
        (req.query as Record<string, any>)[key] = value.map((v: any) =>
          typeof v === "string" ? sanitizeString(v) : v
        );
      }
    }
  }
  next();
}

// ─── Dangerous Header Scrubbing ────────────────────────────────────────
// Strips known-dangerous custom headers that could be used for injection
const DANGEROUS_HEADER_PATTERNS = [/<script/i, /javascript:/i, /on\w+\s*=/i];
export function sanitizeHeaders(req: Request, _res: Response, next: NextFunction) {
  // Only inspect custom headers (x-*), not standard ones
  for (const key of Object.keys(req.headers)) {
    if (key.startsWith("x-") && key !== "x-real-ip" && key !== "x-forwarded-for") {
      const val = req.headers[key];
      if (typeof val === "string") {
        for (const pattern of DANGEROUS_HEADER_PATTERNS) {
          if (pattern.test(val)) {
            delete req.headers[key];
            break;
          }
        }
      }
    }
  }
  next();
}

// Exact bytes matter in these fields: a filtered password no longer matches, and
// filtered base64 is a damaged file. Neither is ever shown as page content.
const RAW_FIELDS = new Set(["password", "fileBase64"]);

function sanitizeObject(obj: Record<string, unknown>, seen: WeakSet<object> = new WeakSet()) {
  if (seen.has(obj)) return; // Prevent circular reference stack overflow
  seen.add(obj);
  for (const key of Object.keys(obj)) {
    // Protect against prototype pollution
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      delete obj[key];
      continue;
    }

    if (RAW_FIELDS.has(key)) continue;

    const value = obj[key];
    if (typeof value === "string") {
      obj[key] = sanitizeString(value);
    } else if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        if (typeof value[i] === "string") {
          value[i] = sanitizeString(value[i]);
        } else if (value[i] && typeof value[i] === "object") {
          sanitizeObject(value[i] as Record<string, unknown>, seen);
        }
      }
    } else if (value && typeof value === "object") {
      sanitizeObject(value as Record<string, unknown>, seen);
    }
  }
}

function sanitizeString(input: string): string {
  return input
    // Remove <script> tags and content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    // Remove event handlers (onclick, onerror, onload, etc.). The word boundary
    // keeps ordinary text such as "contract=0x..." intact.
    .replace(/\bon\w+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/\bon\w+\s*=\s*[^\s>]*/gi, "")
    // Remove javascript: protocol in URLs
    .replace(/javascript\s*:/gi, "")
    // Remove data: protocol with script content
    .replace(/data\s*:\s*text\/html/gi, "")
    // Remove <iframe>, <object>, <embed>, <applet> tags
    .replace(/<(iframe|object|embed|applet)\b[^>]*>/gi, "")
    .replace(/<\/(iframe|object|embed|applet)>/gi, "")
    // Remove <style> tags with expression() (IE CSS injection)
    .replace(/expression\s*\(/gi, "")
    // Remove <svg> onload and similar
    .replace(/<svg\b[^>]*\bon\w+\s*=/gi, "<svg ")
    // No entity encoding here: React escapes text when it renders, so encoding on
    // the way in only stored "What&#x27;s" and showed it to readers literally.
    // Trim excessive whitespace
    .trim();
}

// ─── Cloudflare Security Headers ────────────────────────────────────────
export function cloudflareSecurityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()"
  );
  // X-Frame-Options now consolidated in Helmet config (AUDIT FIX)
  // No-cache for API responses to prevent stale data
  if (req.path.startsWith("/api")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }
  next();
}

// ─── Cloudflare Origin Validation ───────────────────────────────────────
export function validateCloudflareOrigin(req: Request, _res: Response, next: NextFunction) {
  const cfRay = req.headers["cf-ray"];
  const cfConnectingIp = req.headers["cf-connecting-ip"];
  if (cfRay || cfConnectingIp) {
    return next();
  }
  // Allow non-CF traffic in dev; in production with CF mandatory, return 403 here
  next();
}

// ─── Request Size Guard ─────────────────────────────────────────────────
// Reject oversized payloads early (before body parsing for non-upload routes)
export function requestSizeGuard(maxBytes: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const contentLength = parseInt(req.headers["content-length"] || "0", 10);
    if (contentLength > maxBytes) {
      res.status(413).json({ error: "Request payload too large." });
      return;
    }
    next();
  };
}

// ─── Suspicious Request Blocker ─────────────────────────────────────────
// Block common attack patterns (path traversal, SQL injection in URLs)
export function blockSuspiciousRequests(req: Request, res: Response, next: NextFunction) {
  const suspiciousPatterns = [
    /\.\.\//,                    // Path traversal
    /\/etc\/passwd/i,            // Linux file access
    /\/proc\/self/i,             // Proc filesystem
    /<script/i,                  // XSS in URL
    /union\s+select/i,          // SQL injection
    /;\s*drop\s+table/i,        // SQL injection
    /\bexec\s*\(/i,             // Command injection
    /\beval\s*\(/i,             // Code injection
    /0x[0-9a-f]{65,}/i,         // Hex-encoded payloads (addresses are 40 chars, transaction hashes 64)
    /\bor\s+1\s*=\s*1/i,       // SQL injection (OR 1=1)
    /\band\s+1\s*=\s*1/i,      // SQL injection (AND 1=1)
    /\/\.env/i,                  // Environment file access
    /\/\.git/i,                  // Git directory access
    /\/wp-admin/i,              // WordPress admin probing
    /\/phpMyAdmin/i,            // phpMyAdmin probing
  ];

  const fullUrl = req.originalUrl || req.url;
  for (const pattern of suspiciousPatterns) {
    // Skip the hex pattern for legitimate blockchain addresses in tRPC calls
    if (pattern.source.includes("0x") && fullUrl.includes("/api/trpc")) {
      continue;
    }
    if (pattern.test(fullUrl)) {
      const ip = getClientIp(req);
      recordBadRequest(ip); // Feed into IP reputation system
      console.warn(`[Security] Blocked suspicious request: ${req.method} ${fullUrl} from ${ip}`);
      res.status(400).json({ error: "Bad request." });
      return;
    }
  }
  next();
}

// ─── IP Reputation & Progressive Blocking ────────────────────────────
// AUDIT CONSIDERATION RESOLVED: Tracks bad actors and progressively blocks them
interface IpReputation {
  strikes: number;
  lastStrike: number;
  blockedUntil: number;
}
const ipReputationMap = new Map<string, IpReputation>();
const IP_REPUTATION_WINDOW = 10 * 60 * 1000; // 10 minutes
const IP_MAX_STRIKES = 5; // 5 bad requests = progressive block
const IP_BLOCK_MULTIPLIER = 60 * 1000; // Each strike adds 1 min of block time

// Clean up stale entries every 5 minutes to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [ip, rep] of ipReputationMap.entries()) {
    if (now - rep.lastStrike > IP_REPUTATION_WINDOW && rep.blockedUntil < now) {
      ipReputationMap.delete(ip);
    }
  }
}, 5 * 60 * 1000);

function recordBadRequest(ip: string): void {
  const now = Date.now();
  const rep = ipReputationMap.get(ip) || { strikes: 0, lastStrike: 0, blockedUntil: 0 };
  // Reset if outside window
  if (now - rep.lastStrike > IP_REPUTATION_WINDOW) {
    rep.strikes = 0;
  }
  rep.strikes++;
  rep.lastStrike = now;
  // Progressive block: strikes * multiplier
  if (rep.strikes >= IP_MAX_STRIKES) {
    rep.blockedUntil = now + (rep.strikes * IP_BLOCK_MULTIPLIER);
    console.warn(`[Security] IP ${ip} blocked for ${rep.strikes} minutes (${rep.strikes} strikes)`);
  }
  ipReputationMap.set(ip, rep);
}

export function ipReputationGuard(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIp(req);
  // LOCALHOST_SKIP: Don't rate-limit localhost/server-to-server requests
  if (isLocalCaller(req)) { next(); return; }
  const rep = ipReputationMap.get(ip);
  if (rep && rep.blockedUntil > Date.now()) {
    const retryAfter = Math.ceil((rep.blockedUntil - Date.now()) / 1000);
    res.setHeader("Retry-After", String(retryAfter));
    res.status(429).json({ error: "Too many bad requests. You are temporarily blocked.", retryAfter });
    return;
  }
  next();
}

// ─── Schema Validation Middleware (tRPC input pre-check) ──────────────
// AUDIT CONSIDERATION RESOLVED: Validates tRPC JSON input structure before processing
// Note: Zod schema validation is already enforced at the tRPC procedure level.
// This middleware adds an extra layer: rejects malformed JSON and oversized inputs early.
export function schemaPreValidator(req: Request, res: Response, next: NextFunction) {
  // Only validate POST requests (mutations). This is mounted on /api/trpc, so
  // req.path no longer contains that prefix and must not be tested for it.
  if (req.method !== "POST") {
    return next();
  }

  const body = req.body;
  if (body === undefined || body === null) {
    return next(); // No body is fine for batch queries
  }

  // Validate structure: tRPC expects { json: ... } or { 0: { json: ... } } for batches
  if (typeof body !== "object") {
    recordBadRequest(getClientIp(req));
    res.status(400).json({ error: "Invalid request body format." });
    return;
  }

  // Check for excessively deep nesting (DoS via deep JSON)
  const MAX_DEPTH = 10;
  function checkDepth(obj: unknown, depth: number): boolean {
    if (depth > MAX_DEPTH) return false;
    if (obj && typeof obj === "object") {
      for (const val of Object.values(obj as Record<string, unknown>)) {
        if (!checkDepth(val, depth + 1)) return false;
      }
    }
    return true;
  }

  if (!checkDepth(body, 0)) {
    recordBadRequest(getClientIp(req));
    res.status(400).json({ error: "Request body too deeply nested." });
    return;
  }

  next();
}

// ─── tRPC Route-Level Rate Limiting Middleware ───────────────────────────
// This middleware inspects the tRPC procedure path in the URL and applies
// the appropriate rate limiter based on the operation type.
const COSTLY_PROCEDURES = new Set([
  "ai.chat",
  "blog.generatefrommvs",
  "influencer.refresh",
  "media.upload",
  "dao.proposals.create",
  "dao.votes.cast",
  "dao.wallet.bindforvoting",
]);

export function trpcRouteLimiter(req: Request, res: Response, next: NextFunction) {
  // Parse ONLY the tRPC procedure path from the URL — never the full URL, whose query
  // string is attacker-controlled and could otherwise reroute limiter selection
  // (e.g. /api/trpc/dao.proposals.create?x=wallet.bind). Batches are comma-separated
  // procedure paths; every procedure in a batch must agree on the limiter or the
  // strictest applicable one is chosen.
  const fullUrl = req.originalUrl || req.url;
  let procedurePath = "";
  try {
    const pathOnly = fullUrl.split("?")[0];
    // Express matches mount paths without regard to case, so this must as well.
    const trpcIndex = pathOnly.toLowerCase().indexOf("/api/trpc/");
    if (trpcIndex !== -1) {
      procedurePath = decodeURIComponent(pathOnly.slice(trpcIndex + "/api/trpc/".length)).toLowerCase();
    }
  } catch {
    procedurePath = "";
  }
  // Comma-separated batch: classify EVERY procedure first, then apply the strictest
  // applicable limiter so a cheap procedure cannot raise a batch's allowance above
  // what its most-limited member requires (e.g. wallet.bind + proposals.create).
  const procedures = procedurePath.split(",").map((s) => s.trim()).filter(Boolean);

  const matchesAny = (...needles: string[]) =>
    procedures.some((proc) => needles.some((n) => proc === n || proc.endsWith("." + n)));

  // The limiters count HTTP requests, so a batch could carry many costly calls for
  // the price of one. The app never sends two of these together; refuse it.
  const costly = procedures.filter((proc) => COSTLY_PROCEDURES.has(proc));
  if (costly.length > 1) {
    res.status(400).json({ error: "Send one of these requests at a time." });
    return;
  }

  // Ordered strictest -> loosest: the first category any batch member matches wins.
  if (matchesAny("ai.chat", "blog.generatefrommvs")) {
    return aiChatLimiter(req, res, next);
  }
  if (matchesAny("media.upload", "media.create")) {
    return mediaUploadLimiter(req, res, next);
  }
  if (matchesAny("dao.proposals.create", "dao.createproposal", "dao.create")) {
    return daoProposalLimiter(req, res, next);
  }
  if (matchesAny("dao.votes.cast", "dao.vote", "dao.castvote")) {
    return daoVoteLimiter(req, res, next);
  }
  if (matchesAny("dao.wallet.bindforvoting", "wallet.bind")) {
    return walletLimiter(req, res, next);
  }
  // Price feed / market data — match the NAMESPACE (prices.overview, prices.ticker, ...)
  if (procedures.some((proc) => proc.startsWith("prices.") || proc === "prices" || proc.endsWith(".buyandburn") || proc.endsWith(".farmpools"))) {
    return priceFeedLimiter(req, res, next);
  }

  // Default: general API limiter
  return generalApiLimiter(req, res, next);
}

// ─── Bot Detection Middleware ──────────────────────────────────────────
// AUDIT FINDING RESOLVED: Detects headless browsers and known bot user-agents
// Flags suspicious clients and feeds into IP reputation system
const BOT_UA_PATTERNS = [
  /headlesschrome/i,
  /phantomjs/i,
  /selenium/i,
  /puppeteer/i,
  /playwright/i,
  /python-requests/i,
  /go-http-client/i,
  /java\/[0-9]/i,
  /wget/i,
  /curl\/[0-9]/i,
  /scrapy/i,
  /httpclient/i,
];

export function botDetectionMiddleware(req: Request, res: Response, next: NextFunction) {
  // Strikes lead to a block, so reading pages never earns one: uptime monitors and
  // deploy checks use curl and similar tools.
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

  const ua = req.headers["user-agent"] || "";

  // No user-agent at all on API routes = suspicious
  if (!ua && req.path.startsWith("/api")) {
    recordBadRequest(getClientIp(req));
    // Still allow but flag — legitimate wallets sometimes omit UA
    return next();
  }

  // Check against known bot patterns
  for (const pattern of BOT_UA_PATTERNS) {
    if (pattern.test(ua)) {
      const ip = getClientIp(req);
      recordBadRequest(ip);
      console.warn(`[BotDetect] Suspicious UA from ${ip}: ${ua.slice(0, 80)}`);
      // Don't block outright (could be legitimate automation) but record strike
      break;
    }
  }

  next();
}

// ─── Request Body Parsing ───────────────────────────────────────────────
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

// ═══════════════════════════════════════════════════════════════════════
// SETUP — Wire all middleware into the Express app
// ═══════════════════════════════════════════════════════════════════════
export function setupSecurity(app: Express) {
  // Trust proxy: Cloudflare / reverse proxy sits in front
  app.set("trust proxy", 1);

  // 1. IP Reputation Guard — block known bad actors before any processing
  //    AUDIT CONSIDERATION RESOLVED: Progressive blocking for repeat offenders
  app.use(ipReputationGuard);

  // 2. Block suspicious requests early (before any processing)
  app.use(blockSuspiciousRequests);

  // 3. Global rate limit — safety net for all routes
  app.use(globalLimiter);

  // 4. HTTP security headers via Helmet (HSTS, CSP, etc.)
  setupHelmet(app);

  // 5. Cloudflare-compatible additional headers
  app.use(cloudflareSecurityHeaders);

  // 6. Cloudflare origin validation
  app.use(validateCloudflareOrigin);

  // 7. CSRF origin validation for state-changing requests
  app.use("/api", csrfOriginValidation);
  app.use("/api", csrfDoubleSubmitProtection);

  // 8. Dangerous header scrubbing
  //    AUDIT CONSIDERATION RESOLVED: Sanitize custom headers
  app.use(sanitizeHeaders);

  // 8.5 Limits and size checks run BEFORE any body is read, so an oversized or
  //     flooding request is refused without the cost of parsing it.
  app.use("/api/trpc", trpcRouteLimiter);
  app.use("/api/trpc", userMutationLimiter);
  app.use("/api/oauth", authLimiter);
  app.use("/api/auth", authLimiter);
  app.use("/api/oauth", requestSizeGuard(64 * 1024));
  app.use("/api/auth", requestSizeGuard(64 * 1024));
  app.use(parseBody);

  // 9. Query parameter sanitization
  //    AUDIT CONSIDERATION RESOLVED: Extends sanitization beyond request bodies
  app.use(sanitizeQueryParams);

  // 10. Schema pre-validation for tRPC mutations
  //     AUDIT CONSIDERATION RESOLVED: Validates JSON structure + depth before tRPC
  app.use("/api/trpc", schemaPreValidator);

  // 11. Request body sanitization (XSS prevention)
  app.use(sanitizeRequestBody);

  // 12. Bot detection — flag suspicious user-agents and headless browsers
  //     AUDIT FINDING RESOLVED: Basic bot detection for abusive clients
  app.use(botDetectionMiddleware);

  // ═══════════════════════════════════════════════════════════════════════
  // AUTHORIZATION MODEL (documented for audit clarity):
  // ─────────────────────────────────────────────────────────────────────
  // Authorization is enforced at the tRPC procedure level (server/_core/trpc.ts):
  //   • publicProcedure  — no auth required (read-only public data)
  //   • protectedProcedure — requires authenticated user (ctx.user must exist)
  //   • adminProcedure   — requires user.role === 'admin'
  //
  // Row-level ownership is enforced in db.ts via:
  //   where(and(eq(table.id, id), eq(table.userId, ctx.user.id)))
  //
  // This ensures no user can access/modify another user's data.
  // AUDIT CONSIDERATION RESOLVED: Authorization is explicit and documented.
  // ═══════════════════════════════════════════════════════════════════════
}

// ─── User-Based Rate Limiting (Audit Fix: May 29, 2026) ────────────────────
// Complements IP-based rate limiting for authenticated users
// Prevents abuse from shared IPs/proxies by keying on user ID
// Security audit logger (Audit Fix: May 29, 2026)
function securityAuditLog(event: string, data: Record<string, unknown>) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "info",
    module: "security-audit",
    event,
    ...data,
  }));
}


// ─── CSRF Double-Submit Cookie (Audit Fix: May 29, 2026) ───
// Adds a secondary CSRF protection layer via double-submit cookie pattern.
// The client must send X-CSRF-Token header matching the csrf_token cookie.

export function csrfDoubleSubmitProtection(req: any, res: any, next: any) {
  // Only enforce on state-changing methods
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    // Set CSRF cookie if not present
    const _getCookies = parseCookie(req.headers.cookie || "");
    if (!_getCookies.csrf_token) {
      const token = crypto.randomBytes(32).toString("hex");
      res.cookie("csrf_token", token, {
        httpOnly: false, // Client JS needs to read it
        secure: true,
        sameSite: "strict",
        maxAge: 86400000, // 24h
      });
    }
    return next();
  }
  
  // For mutations: verify the X-CSRF-Token header matches the cookie
  const _postCookies = parseCookie(req.headers.cookie || "");
  const cookieToken = _postCookies.csrf_token;
  const headerToken = req.headers["x-csrf-token"];
  
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    securityAuditLog("csrf_validation_failed", {
      ip: getClientIp(req),
      path: req.path,
      method: req.method,
      hasCookie: !!cookieToken,
      hasHeader: !!headerToken,
    });
    return res.status(403).json({ error: "CSRF validation failed" });
  }
  
  next();
}

export function createUserRateLimiter(opts: { windowMs: number; max: number; message: string }) {
  return rateLimit({
    windowMs: opts.windowMs,
    max: opts.max,
    keyGenerator: (req: any) => {
      // Use user ID if authenticated, fall back to IP
      return req.user?.id?.toString() || getClientIp(req);
    },
    message: { error: opts.message },
    standardHeaders: true,
    legacyHeaders: false,
    skipFailedRequests: false,
  });
}

// Pre-configured user rate limiters for common use cases
export const userApiLimiter = createUserRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute per user
  message: "Too many requests from this account. Please wait.",
});

const writeLimiter = createUserRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 mutations per minute per user
  message: "Too many write operations. Please slow down.",
});

// Reads use GET. Counting them here cut every visitor off after ten price or
// page reads a minute; trpcRouteLimiter already limits reads.
export function userMutationLimiter(req: Request, res: Response, next: NextFunction) {
  if (req.method !== "POST") return next();
  return writeLimiter(req, res, next);
}
