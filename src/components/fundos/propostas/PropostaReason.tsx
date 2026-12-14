import { useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";

import { formatPropostoEm } from "@/lib/propostaGroups";
import { RaciocinioText } from "@/components/fundos/propostas/RaciocinioText";
import type { PropostaFonte } from "@/types/propostas";

// Above this many characters the reasoning starts folded to its first lines, with "ver mais".
const FOLD_CHARS = 220;

/**
 * Agent reasoning shown above a pending proposal (a `DocumentTable` or `PrazoItem`
 * row). The `[n]` markers in the text are the only way into the sources: each one
 * opens the cited source via `onOpenSource`. A long one starts folded to its first
 * lines; the text is all there, only clipped, so its sources stay reachable.
 */
export function PropostaReason({
  raciocinio,
  fontes,
  onOpenSource,
  chat,
  propostoEm,
}: {
  raciocinio: string;
  fontes: PropostaFonte[];
  onOpenSource: (fonte: PropostaFonte) => void;
  /** What sits at the end of the title row: the icon of the conversation about the proposal. */
  chat?: ReactNode;
  /** When the agent proposed it (ISO), shown next to the title. */
  propostoEm?: string;
}) {
  const foldable = raciocinio.length > FOLD_CHARS;
  const [expanded, setExpanded] = useState(false);
  const when = formatPropostoEm(propostoEm);
  return (
    <div className="mb-3 px-0.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Sparkles className="h-3 w-3" /> Raciocínio do agente
          {when && <span className="font-normal normal-case tracking-normal">· proposta em {when}</span>}
        </div>
        {chat}
      </div>
      <p
        className={`max-w-[80ch] text-[13px] leading-relaxed text-foreground ${
          foldable && !expanded ? "line-clamp-2" : ""
        }`}
      >
        <RaciocinioText raciocinio={raciocinio} fontes={fontes} onOpenSource={onOpenSource} />
      </p>
      {foldable && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-[12px] font-medium text-primary hover:underline"
        >
          {expanded ? "ver menos" : "ver mais"}
        </button>
      )}
    </div>
  );
}
