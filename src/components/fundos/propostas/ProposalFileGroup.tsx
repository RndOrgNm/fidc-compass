import { useState, type ReactNode } from "react";
import { ChevronRight, FileText } from "lucide-react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { formatPropostoEm } from "@/lib/propostaGroups";

/**
 * One source file's proposals, under a header with the file name, how many there are and when the
 * newest was proposed. It opens and closes; the open state is its own, kept while the list reloads.
 */
export function ProposalFileGroup({
  arquivo,
  count,
  latest,
  defaultOpen,
  children,
}: {
  arquivo: string;
  count: number;
  latest?: string;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const when = formatPropostoEm(latest);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-md px-1 py-2 text-left hover:bg-muted/40"
        >
          <ChevronRight
            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`}
          />
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate text-sm font-semibold text-foreground">{arquivo}</span>
          <span className="shrink-0 text-[12px] text-muted-foreground">
            · {count} {count === 1 ? "proposta" : "propostas"}
            {when ? ` · ${when}` : ""}
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 flex flex-col gap-5 pl-6">{children}</CollapsibleContent>
    </Collapsible>
  );
}
