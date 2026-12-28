import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

/** client/public/site.js holds the day/night and language choices, on the WordPress pages too. */
interface HeroSite {
  LANGS: Record<string, string>;
  mode: "day" | "night";
  lang: string;
  subscribe: (fn: () => void) => () => void;
}
export const heroSite = () => (window as { heroSite?: HeroSite }).heroSite;
export const onSiteChange = (fn: () => void) => heroSite()?.subscribe(fn) ?? (() => {});

export const useMode = () => useSyncExternalStore(onSiteChange, () => heroSite()?.mode ?? "night");

/** No click handler here: site.js listens for data-site-mode. */
export default function ModeSwitch() {
  const day = useMode() === "day";
  if (!heroSite()) return null;
  return (
    <button type="button" className="site-mode" data-site-mode="" aria-label="Day mode" aria-pressed={day} title={day ? "Switch to night" : "Switch to day"}>
      <Sun className="sun" aria-hidden="true" />
      <Moon className="moon" aria-hidden="true" />
    </button>
  );
}
