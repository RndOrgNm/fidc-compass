import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { listNotasObrigacao } from "@/lib/api/prazoService";
import { prazoKeys } from "@/lib/queryKeys";
import { MES_ABBR } from "./prazoMeta";

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "2026-10" → "OUT/2026". */
function cicloLabel(ciclo: string): string {
  const [y, m] = ciclo.split("-").map(Number);
  return `${MES_ABBR[m - 1]}/${y}`;
}

interface NotasHistoricoProps {
  obrigacaoId: string;
  /** The instance whose notes are edited above: its notes are left out here. */
  instanciaId: string;
  enabled: boolean;
}

/** Read-only notes of the obligation's other cycles, newest first. The notes are still written
 * per cycle, in the section above; this only shows what was said in the cycles before. */
export function NotasHistorico({ obrigacaoId, instanciaId, enabled }: NotasHistoricoProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: prazoKeys.notasObrigacao(obrigacaoId),
    queryFn: () => listNotasObrigacao(obrigacaoId),
    enabled,
  });

  const outras = (data?.items ?? []).filter((n) => n.instancia_id !== instanciaId);

  return (
    <div className="flex min-h-0 flex-col gap-2 border-t pt-3">
      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        Outros ciclos
      </span>
      {isLoading ? (
        <div className="flex items-center py-2 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando histórico...
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Não foi possível carregar o histórico.</p>
      ) : outras.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma nota em outros ciclos.</p>
      ) : (
        <div className="max-h-[220px] space-y-2 overflow-y-auto pr-3">
          {outras.map((n) => (
            <div key={n.id} className="space-y-1 rounded-md border p-3 text-sm">
              <p className="whitespace-pre-wrap">{n.content}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                  {cicloLabel(n.ciclo)}
                </span>
                <span>{formatDate(n.created_at)}</span>
                {n.created_by && <span className="font-medium">{n.created_by}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
