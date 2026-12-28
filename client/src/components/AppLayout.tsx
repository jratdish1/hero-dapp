import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { TOKEN_AUDIT_PDF_URL, TOKEN_KYC_PDF_URL } from "@/lib/external-links";
import { MAIN_NAV, NAV_GROUPS, type NavItem } from "@/mission/nav";
import { isPaused } from "@/mission/pausedPaths";
import { usd } from "@/mission/format";
import { Go } from "@/mission/Go";
import { Move } from "@/mission/ui";
import { useWallet } from "@/mission/wallet";
import "@/mission/mission.css";
import { useLanguage } from "../contexts/LanguageContext";
import IncidentBanner from "./IncidentBanner";
import IntroOverlay from "./IntroOverlay";
import LanguageSelector from "./LanguageSelector";
import ModeSwitch from "./ModeSwitch";
import { NetworkSwitcher } from "./NetworkSwitcher";
import ScrollToTop from "./ScrollToTop";
import { WalletButton } from "./WalletButton";

/** The four main tools that are open right now. The rest are under More. */
const TABS = MAIN_NAV.filter((i) => !isPaused(i.path)).slice(0, 4);

function NavLink({ item, onGo }: { item: NavItem; onGo?: () => void }) {
  const [location] = useLocation();
  const { t } = useLanguage();
  const Icon = item.icon;
  return (
    <Go href={item.path} className="mc-link" aria-current={location === item.path ? "page" : undefined} onClick={onGo}>
      <Icon aria-hidden="true" />
      {t(item.label)}
      {isPaused(item.path) && <small>{t("Paused")}</small>}
    </Go>
  );
}

function Groups({ onGo }: { onGo?: () => void }) {
  const [location] = useLocation();
  const { t } = useLanguage();
  return (
    <>
      {NAV_GROUPS.map((g) => (
        <details key={g.label} className="mc-group" open={g.items.some((i) => i.path === location) || undefined}>
          <summary>
            {t(g.label)}
            <ChevronDown aria-hidden="true" />
          </summary>
          {g.items.map((i) => (
            <NavLink key={i.path} item={i} onGo={onGo} />
          ))}
        </details>
      ))}
    </>
  );
}

function Foot() {
  const { user, isAuthenticated, logout } = useAuth();
  const { t } = useLanguage();
  return (
    <div className="mc-foot">
      {isAuthenticated && user && (
        <span className="flex w-full items-center justify-between gap-2">
          <span className="truncate">{user.name || "Signed in"}</span>
          <button type="button" onClick={() => logout()} className="grid h-11 w-11 place-items-center text-[var(--teal)]" aria-label={t("Sign Out")}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </span>
      )}
      <a href={TOKEN_AUDIT_PDF_URL} target="_blank" rel="noopener noreferrer">Token audit</a>
      <a href={TOKEN_KYC_PDF_URL} target="_blank" rel="noopener noreferrer">KYC certificate</a>
    </div>
  );
}

/** Wallet total, on every page. Says when part of the wallet couldn't be read instead of quietly showing less. */
function Total() {
  const { connected, loading, worth, failed } = useWallet();
  if (!connected) return null;
  return (
    <div className="mc-sum" aria-live="polite">
      <b className="tabular-nums">{loading ? "Reading wallet…" : worth.known ? usd(worth.total) : "No prices"}</b>
      {!loading && (
        <span>
          {failed.length > 0 ? <span className="text-[var(--warn)]">Some balances didn’t load</span> : !worth.known ? <span className="text-[var(--dim)]">Price feed is down</span> : <><Move value={worth.changePct} /> <span className="text-[var(--dim)]">today</span></>}
        </span>
      )}
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { t } = useLanguage();
  const sheet = useRef<HTMLDialogElement>(null);
  const close = () => sheet.current?.close();

  useEffect(close, [location]);

  // Past the phone width the menu is hidden, but an open dialog would still block the page behind it.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 821px)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <>
      <IntroOverlay />
      <div className="mc">
        <header className="mc-bar">
          <Go href="/" className="mc-brand" aria-label="HERO home">
            <img src="/mission/mark.webp" width={38} height={38} alt="" />
            HERO
          </Go>
          <NetworkSwitcher />
          <Total />
          <span className="mc-lang">
            <ModeSwitch />
            <LanguageSelector />
          </span>
          <WalletButton />
        </header>
        <div className="mc-shell">
          <nav className="mc-rail" aria-label="Main">
            {MAIN_NAV.map((i) => (
              <NavLink key={i.path} item={i} />
            ))}
            <Groups />
            <Foot />
          </nav>
          <main className="mc-main">
            <div className="mb-4 overflow-hidden rounded-md">
              <IncidentBanner />
            </div>
            {children}
          </main>
        </div>
        <nav className="mc-tabs" aria-label="Main, small screens">
          {TABS.map((i) => {
            const Icon = i.icon;
            return (
              <Link key={i.path} href={i.path} aria-current={location === i.path ? "page" : undefined}>
                <Icon aria-hidden="true" />
                {t(i.label).replace(" HERO", "")}
              </Link>
            );
          })}
          <button type="button" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog">
            <Menu aria-hidden="true" />
            More
          </button>
        </nav>
        <dialog ref={sheet} className="mc-sheet" aria-label="All pages" onClick={(e) => e.target === e.currentTarget && close()}>
          <header>
            <b>Everything else</b>
            <button type="button" onClick={close}>Close</button>
          </header>
          <div className="mc-set">
            <span>Day mode</span>
            <ModeSwitch />
          </div>
          {MAIN_NAV.filter((i) => !TABS.includes(i)).map((i) => (
            <NavLink key={i.path} item={i} onGo={close} />
          ))}
          <Groups onGo={close} />
          <div className="px-3 pt-4">
            <LanguageSelector />
          </div>
          <Foot />
        </dialog>
      </div>
      <ScrollToTop />
    </>
  );
}
