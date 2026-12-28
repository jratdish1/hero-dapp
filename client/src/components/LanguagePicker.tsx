import { useSyncExternalStore } from "react";
import { Languages } from "lucide-react";
import { heroSite, onSiteChange } from "./ModeSwitch";

/** client/public/site.js does the translating, on the WordPress pages too. It listens for data-site-lang. */
export default function LanguagePicker() {
  const lang = useSyncExternalStore(onSiteChange, () => heroSite()?.lang ?? "en");
  const site = heroSite();
  if (!site) return null;
  return (
    <label className="site-lang" translate="no">
      <Languages aria-hidden="true" />
      <span className="sr-only">Language</span>
      <select data-site-lang="" value={lang} onChange={() => {}}>
        {Object.entries(site.LANGS).map(([code, name]) => (
          <option key={code} value={code} lang={code}>{name}</option>
        ))}
      </select>
    </label>
  );
}
