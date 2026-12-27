/**
 * SecurityNotice — site-wide DO-NOT-FUND banner (queue row 216, 2026-10-22).
 * Read-only text. Renders on every route (mounted in App above the router),
 * independent of the selected chain. Dismissal lasts for the browser session
 * only. It sits in normal flow with no z-index, so it can never cover a wallet
 * dialog. Addresses are DEFANGED so they cannot be copied into a wallet.
 */
import React, { useState } from "react";
import "../mission/notice.css";
import { useLanguage } from "../contexts/LanguageContext";
import {
  DO_NOT_FUND_LIST,
  SECURITY_NOTICE_TITLE,
  SECURITY_NOTICE_TEXT,
  SECURITY_NOTICE_DEFANG_NOTE,
  SECURITY_NOTICE_DISMISS,
  isNoticeDismissedForSession,
  dismissNoticeForSession,
} from "../lib/securityContainment";

export default function SecurityNotice() {
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState<boolean>(() => isNoticeDismissedForSession());
  if (dismissed) return null;

  return (
    <div
      role="region"
      aria-label="Security notice"
      data-testid="security-notice"
      className="mc-alert"
    >
      <div>
        <div>
          <p>
            <strong>{t(SECURITY_NOTICE_TITLE)}:</strong> {t(SECURITY_NOTICE_TEXT)}
          </p>
          <details>
            <summary>See the {DO_NOT_FUND_LIST.length} addresses</summary>
            <ul data-testid="do-not-fund-list">
              {DO_NOT_FUND_LIST.map((e) => (
                <li key={e.display}>
                  <code>{e.display}</code>
                  {t(e.label)} ({e.chain})
                </li>
              ))}
            </ul>
            <p>{t(SECURITY_NOTICE_DEFANG_NOTE)}</p>
          </details>
        </div>
        <button
          type="button"
          onClick={() => {
            dismissNoticeForSession();
            setDismissed(true);
          }}
        >
          {t(SECURITY_NOTICE_DISMISS)}
        </button>
      </div>
    </div>
  );
}
