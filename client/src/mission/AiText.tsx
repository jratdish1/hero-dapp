/**
 * An AI answer, shown as formatted text. What someone pastes into a question can
 * steer the answer, so raw HTML stays off and pictures never load from it.
 */
import type { ComponentProps } from "react";
import { defaultRehypePlugins, Streamdown } from "streamdown";
import { disableMermaidDiagrams } from "@/lib/csp-safe-markdown";

type Plugins = NonNullable<ComponentProps<typeof Streamdown>["rehypePlugins"]>;

const [harden, settings] = defaultRehypePlugins.harden as [Plugins[number], Record<string, unknown>];
const SAFE = [[harden, { ...settings, allowedImagePrefixes: [] }]] as unknown as Plugins;

export function AiText({ children }: { children: string }) {
  return (
    <div translate="no">
      <Streamdown rehypePlugins={SAFE}>{disableMermaidDiagrams(children)}</Streamdown>
    </div>
  );
}
