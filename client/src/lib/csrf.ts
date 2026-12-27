/** The server sets this cookie on any read from /api and wants it back, in a header, on every write. */
export function getCsrfToken(cookies: string = document.cookie): string | null {
  return cookies.match(/(?:^|;\s*)csrf_token=([^;]+)/)?.[1] ?? null;
}

/** The header for a write. A page that hasn't read anything yet has no cookie, so it asks for one first. */
export async function csrfHeaders(): Promise<Record<string, string>> {
  if (!getCsrfToken()) {
    await fetch("/api/trpc/auth.me", { credentials: "include" }).catch(() => undefined);
  }
  const token = getCsrfToken();
  return token ? { "X-CSRF-Token": token } : {};
}
