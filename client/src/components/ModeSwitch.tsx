import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

/** client/public/site.js holds the choice and does the switching, on the WordPress pages too. */
interface HeroSite {
  mode: "day" | "night";
  subscribe: (fn: () => void) => () => void;
}
const site = () => (window as { heroSite?: HeroSite }).heroSite;

export const useMode = () =>
  useSyncExternalStore(
    (fn) => site()?.subscribe(fn) ?? (() => {}),
    () => site()?.mode ?? "night",
  );

/** No click handler here: site.js listens for data-site-mode. */
export default function ModeSwitch() {
  const day = useMode() === "day";
  if (!site()) return null;
  return (
    <button type="button" className="site-mode" data-site-mode="" aria-label="Day mode" aria-pressed={day} title={day ? "Switch to night" : "Switch to day"}>
      <Sun className="sun" aria-hidden="true" />
      <Moon className="moon" aria-hidden="true" />
    </button>
  );
}
