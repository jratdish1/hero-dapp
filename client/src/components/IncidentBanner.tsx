import "../mission/notice.css";
import { HERO_INCIDENT_HEADLINE, HERO_INCIDENT_MAINTENANCE, HERO_INCIDENT_MESSAGE } from "../lib/incident-flags";

/**
 * Site-wide incident maintenance banner (DApp layout and public landing page).
 *
 * Uses role="status" (polite live region), not role="alert": page-level alerts
 * such as the swap-intent "Chain changed after review" message must remain the
 * only role="alert" elements so assistive tech and tests find the right one.
 * It is in normal document flow, so it does not overlay or intercept clicks.
 * The headline is always visible; the full message opens under it.
 */
export default function IncidentBanner() {
  if (!HERO_INCIDENT_MAINTENANCE) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Maintenance notice"
      data-testid="hero-incident-banner"
      className="mc-notice"
    >
      <details>
        <summary>
          <strong>{HERO_INCIDENT_HEADLINE}</strong> <u>What you can still do</u>
        </summary>
        <p>{HERO_INCIDENT_MESSAGE}</p>
      </details>
    </div>
  );
}
