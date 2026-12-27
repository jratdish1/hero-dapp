/**
 * Only parse JSON API responses. A missing API route that answered with the HTML
 * app shell (HTTP 200) must be treated as a failure, not parsed (red-team P1-4).
 */
export function isJsonResponse(res: Pick<Response, "ok" | "headers">): boolean {
  if (!res.ok) return false;
  const type = res.headers.get("content-type") || "";
  return /\bjson\b/i.test(type);
}
