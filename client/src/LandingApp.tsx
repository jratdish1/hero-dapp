import ErrorBoundary from "./components/ErrorBoundary";
import SecurityNotice from "./components/SecurityNotice";
import { LanguageProvider } from "./contexts/LanguageContext";
import IncidentBanner from "./components/IncidentBanner";
import { ThemeProvider } from "./contexts/ThemeContext";
import { usePageSEO } from "./hooks/usePageSEO";
import Home from "./pages/Home";

/**
 * Lightweight public bootstrap for the unauthenticated landing page.
 *
 * Keep wallet, RPC, tRPC, and query-client providers out of this module so the
 * public homepage can render without downloading the full DApp runtime.
 */
export default function LandingApp() {
  usePageSEO();

  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <LanguageProvider>
          {/* SECURITY (row 216): DO-NOT-FUND notice also on the public landing page */}
          <SecurityNotice />
          <IncidentBanner />
          <Home />
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
