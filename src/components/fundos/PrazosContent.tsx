import { useState, useMemo, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/clerk-react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  FileDown,
  Sheet as SheetIcon,
  Pencil,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Loader2,
  CalendarClock,
  MessageSquare,
  Sparkles,
  Check,
  X,
  Undo2,
  SquarePen,
  XCircle,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EntityNotesSection } from "@/components/pipeline/shared/EntityNotesSection";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";

import {
  listInstancias,
  listObrigacoes,
  concluirInstancia,
  marcarNaoCumprida,
  reabrirInstancia,
  registrarGatilho,
  deleteObrigacao,
  getRelatorio,
  type Categoria,
  type InstanciaResponse,
  type ObrigacaoResponse,
  type PrazoOwner,
} from "@/lib/api/prazoService";
import { vincularPrazo } from "@/lib/api/documentoService";
import { prazoKeys, alertaKeys, documentoKeys } from "@/lib/queryKeys";
import {
  CAT_META,
  CAT_ORDER,
  STATUS_META,
  MES_ABBR,
  daysFromTodayISO,
  daysTxt,
  displayStatus,
  isEncerrada,
} from "./prazos/prazoMeta";
import {
  ObrigacaoFormDialog,
  type ObrigacaoFormInitial,
} from "./prazos/ObrigacaoFormDialog";
import { exportPrazosPdf, exportRelatorioExcel } from "./prazos/prazoExport";
import { NotasHistorico } from "./prazos/NotasHistorico";
import { RelatorioDialog } from "./prazos/RelatorioDialog";
import { useTeamMembers } from "@/hooks/useTeamMembers";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "./prazos/ResponsavelSelect";
import { PropostaRejectForm } from "@/components/fundos/propostas/PropostaRejectForm";
import type { PropostaDecisao, PropostaPrazo } from "@/types/propostas";

// ── MiniCalendar ──────────────────────────────────────────────────────────────

const MONTH_NAMES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const CAL_YEAR_MIN = 2020;
const CAL_YEAR_MAX = 2035;

function MiniCalendar({
  instancias,
  year,
  month,
  onPrev,
  onNext,
  onGoTo,
}: {
  instancias: InstanciaResponse[];
  year: number;
  month: number; // 0-indexed
  onPrev: () => void;
  onNext: () => void;
  onGoTo: (year: number, month: number) => void;
}) {
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const todayDay = isCurrentMonth ? today.getDate() : -1;

  const first = new Date(year, month, 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const byDay: Record<number, { color: string; done: boolean }[]> = {};
  instancias.forEach((i) => {
    if (!i.data_vencimento) return;
    const [y, m, d] = i.data_vencimento.split("-").map(Number);
    if (m === month + 1 && y === year) {
      (byDay[d] = byDay[d] || []).push({ color: CAT_META[i.categoria].color, done: isEncerrada(i.status) });
    }
  });

  const cells: (number | null)[] = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="sticky top-6 rounded-xl border border-border bg-card/50 p-[18px]">
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={onPrev}
          aria-label="Mês anterior"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-border bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-1">
          <Select value={String(month)} onValueChange={(v) => onGoTo(year, Number(v))}>
            <SelectTrigger className="h-auto gap-1 border-none bg-transparent p-0 text-sm font-semibold shadow-none focus:ring-0 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:opacity-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTH_NAMES.map((name, i) => (
                <SelectItem key={i} value={String(i)}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => onGoTo(Number(v), month)}>
            <SelectTrigger className="h-auto gap-1 border-none bg-transparent p-0 text-sm font-semibold shadow-none focus:ring-0 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:opacity-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: CAL_YEAR_MAX - CAL_YEAR_MIN + 1 }, (_, i) => CAL_YEAR_MIN + i).map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <button
          onClick={onNext}
          aria-label="Próximo mês"
          className="flex h-[26px] w-[26px] items-center justify-center rounded-md border border-border bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1">
        {["D","S","T","Q","Q","S","S"].map((d, i) => (
          <div key={i} className="pb-1 text-center text-[9.5px] uppercase tracking-wider text-muted-foreground">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d === null) return <div key={i} className="aspect-square opacity-30" />;
          const pips = (byDay[d] || []).slice(0, 3);
          const isToday = d === todayDay;
          return (
            <div
              key={i}
              className={cn(
                "relative flex aspect-square flex-col items-center justify-center rounded-md text-[12px] tabular-nums text-[#C7CCD4]",
                isToday && "bg-primary/15 font-semibold text-primary"
              )}
            >
              {d}
              {pips.length > 0 && (
                <div className="absolute bottom-[5px] flex gap-[2px]">
                  {pips.map((pip, j) => (
                    <i
                      key={j}
                      className="h-1 w-1 rounded-full"
                      style={{ background: pip.color, opacity: pip.done ? 0.35 : 1 }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3.5">
        {CAT_ORDER.map((c) => (
          <div key={c} className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
            <i className="h-2 w-2 flex-none rounded-full" style={{ background: CAT_META[c].color }} />
            {CAT_META[c].label}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── PrazoItem ─────────────────────────────────────────────────────────────────

/**
 * Proposal mode for an obligation the agent suggests creating from a source
 * document — there is no `InstanciaResponse` yet, so it renders from
 * `proposta.sugestao` instead of an inst, with its own approve/reject/undo.
 */
export interface PrazoItemProposalProps {
  proposta: PropostaPrazo;
  decision: PropostaDecisao | null;
  onApprove: () => void;
  onReject: (motivo: string) => void;
  /** Edit what the agent proposed; the proposal stays pending until it is approved. */
  onEdit?: () => void;
  /** Absent once the decision has been saved: a saved decision cannot be taken back here. */
  onUndo?: () => void;
}

type PrazoItemBaseProps = {
  inst: InstanciaResponse;
  onConcluir: (i: InstanciaResponse) => void;
  onNaoCumprida: (i: InstanciaResponse) => void;
  onReabrir: (i: InstanciaResponse) => void;
  onEditar: (i: InstanciaResponse) => void;
  onExcluir: (i: InstanciaResponse) => void;
  onGatilho: (i: InstanciaResponse, dataEvento: string) => void;
  busy: boolean;
};

type PrazoItemProps = PrazoItemBaseProps | { proposal: PrazoItemProposalProps };

/**
 * Pure dispatcher — holds no hooks of its own, so it can pick between two
 * components with unrelated hook sequences without breaking the rules of
 * hooks (an early return before `RealPrazoItem`'s hooks would).
 */
export function PrazoItem(props: PrazoItemProps) {
  if ("proposal" in props) {
    return <PrazoProposalItem {...props.proposal} />;
  }
  return <RealPrazoItem {...props} />;
}

function RealPrazoItem({ inst, onConcluir, onNaoCumprida, onReabrir, onEditar, onExcluir, onGatilho, busy }: PrazoItemBaseProps) {
  const cat = CAT_META[inst.categoria];
  const st = STATUS_META[displayStatus(inst)];
  const [eventoDate, setEventoDate] = useState(inst.data_evento_gatilho ?? "");
  const [notesOpen, setNotesOpen] = useState(false);

  const venc = inst.data_vencimento;
  const dd = venc ? Number(venc.split("-")[2]) : null;
  const mm = venc ? Number(venc.split("-")[1]) : null;
  const isFechada = isEncerrada(inst.status);
  const isAguardando = inst.status === "AGUARDANDO_GATILHO";
  // A payment that never came: only a deadline that has a date can go unfulfilled.
  const podeNaoCumprir = inst.status === "PENDENTE" || inst.status === "ATRASADO";

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-card/50 px-4 py-3.5 transition-colors hover:border-border/80 hover:bg-card/70 sm:flex-row sm:items-center sm:gap-3.5",
        inst.status === "ATRASADO" && "border-l-2 border-l-destructive",
        inst.status === "PENDENTE" && "border-l-2 border-l-amber-400"
      )}
    >
      {/* Date column */}
      <div className="flex w-full flex-none items-center gap-3 border-border sm:w-[54px] sm:flex-col sm:items-center sm:gap-0 sm:border-r sm:pr-3.5 sm:text-center">
        {dd && mm ? (
          <>
            <div className="text-xl font-semibold tabular-nums leading-none">{String(dd).padStart(2, "0")}</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground sm:mt-1">{MES_ABBR[mm - 1]}</div>
          </>
        ) : (
          <CalendarClock className="h-5 w-5 text-muted-foreground" />
        )}
      </div>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {inst.topico}
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
            style={{ background: `${cat.color}26`, color: cat.color }}
          >
            {cat.label}
          </span>
        </div>

        {inst.observacao && (
          <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-2">{inst.observacao}</p>
        )}

        {inst.responsaveis?.length > 0 && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="flex -space-x-1.5">
              {inst.responsaveis.slice(0, 3).map((r) => (
                <Avatar key={r.id} className="h-4 w-4 ring-1 ring-background">
                  <AvatarFallback className="text-[8px]">{initials(r.nome)}</AvatarFallback>
                </Avatar>
              ))}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {inst.responsaveis.length === 1 ? "Responsável: " : "Responsáveis: "}
              <span className="font-medium text-foreground">
                {inst.responsaveis.map((r) => r.nome).join(", ")}
              </span>
            </span>
          </div>
        )}
        {!inst.recorrente && (
          <span className="mt-1 inline-flex items-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Única
          </span>
        )}

        {/* Gatilho inline editor */}
        {isAguardando && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-muted-foreground">Data do evento:</span>
            <Input
              type="date"
              value={eventoDate}
              onChange={(e) => setEventoDate(e.target.value)}
              className="h-8 w-[150px]"
            />
            <Button
              size="sm"
              variant="secondary"
              className="h-8"
              disabled={!eventoDate || busy}
              onClick={() => onGatilho(inst, eventoDate)}
            >
              Registrar
            </Button>
          </div>
        )}
      </div>

      {/* Right side: status + actions */}
      <div className="flex flex-none flex-col items-start gap-1.5 sm:items-end">
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold", st.cls)}>
          {st.icon}
          {st.label}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {daysTxt(inst.status, inst.data_vencimento)}
        </span>
        <div className="mt-0.5 flex items-center gap-1">
          {isFechada ? (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 gap-1 px-2 text-[11px]"
              disabled={busy}
              onClick={() => onReabrir(inst)}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reabrir
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-[11px]"
                disabled={busy}
                onClick={() => onConcluir(inst)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
              </Button>
              {podeNaoCumprir && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-[11px] text-muted-foreground"
                  disabled={busy}
                  onClick={() => onNaoCumprida(inst)}
                >
                  <XCircle className="h-3.5 w-3.5" /> Não cumprida
                </Button>
              )}
            </>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground"
            aria-label="Notas"
            disabled={busy}
            onClick={() => setNotesOpen(true)}
          >
            <MessageSquare className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground"
            aria-label="Editar"
            disabled={busy}
            onClick={() => onEditar(inst)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            aria-label="Excluir"
            disabled={busy}
            onClick={() => onExcluir(inst)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <Dialog open={notesOpen} onOpenChange={setNotesOpen}>
        <DialogContent className="sm:max-w-md flex max-h-[80vh] flex-col">
          <DialogHeader>
            <DialogTitle>Notas · {inst.topico}</DialogTitle>
          </DialogHeader>
          <EntityNotesSection
            entityType="instancia_obrigacao"
            entityId={inst.id}
            enabled={notesOpen}
          />
          <NotasHistorico obrigacaoId={inst.obrigacao_id} instanciaId={inst.id} enabled={notesOpen} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PrazoProposalItem({ proposta, decision, onApprove, onReject, onEdit, onUndo }: PrazoItemProposalProps) {
  const [rejecting, setRejecting] = useState(false);
  const { sugestao } = proposta;
  const cat = CAT_META[sugestao.categoria];
  const pending = !decision;
  const rejected = decision?.tipo === "rejeitada";

  const venc = sugestao.dataVencimento ?? null;
  const dd = venc ? Number(venc.split("-")[2]) : null;
  const mm = venc ? Number(venc.split("-")[1]) : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-card/50 px-4 py-3.5 transition-colors hover:border-border/80 hover:bg-card/70 sm:flex-row sm:items-center sm:gap-3.5",
        pending && "border-l-2 border-l-primary",
      )}
    >
      {/* Date column */}
      <div className="flex w-full flex-none items-center gap-3 border-border sm:w-[54px] sm:flex-col sm:items-center sm:gap-0 sm:border-r sm:pr-3.5 sm:text-center">
        {dd && mm ? (
          <>
            <div className="text-xl font-semibold tabular-nums leading-none">{String(dd).padStart(2, "0")}</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground sm:mt-1">{MES_ABBR[mm - 1]}</div>
          </>
        ) : (
          <CalendarClock className="h-5 w-5 text-muted-foreground" />
        )}
      </div>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {sugestao.topico}
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
            style={{ background: `${cat.color}26`, color: cat.color }}
          >
            {cat.label}
          </span>
        </div>

        {sugestao.observacao && (
          <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-2">{sugestao.observacao}</p>
        )}

        {sugestao.responsaveis && sugestao.responsaveis.length > 0 && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="flex -space-x-1.5">
              {sugestao.responsaveis.slice(0, 3).map((nome) => (
                <Avatar key={nome} className="h-4 w-4 ring-1 ring-background">
                  <AvatarFallback className="text-[8px]">{initials(nome)}</AvatarFallback>
                </Avatar>
              ))}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {sugestao.responsaveis.length === 1 ? "Responsável: " : "Responsáveis: "}
              <span className="font-medium text-foreground">{sugestao.responsaveis.join(", ")}</span>
            </span>
          </div>
        )}

        {pending && rejecting && (
          <div className="mt-3">
            <PropostaRejectForm
              onCancel={() => setRejecting(false)}
              onConfirm={(motivo) => {
                setRejecting(false);
                onReject(motivo);
              }}
            />
          </div>
        )}
      </div>

      {/* Right side: status + actions */}
      <div className="flex flex-none flex-col items-start gap-1.5 sm:items-end">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold",
            rejected ? "bg-destructive/15 text-destructive" : pending ? "bg-primary/15 text-primary" : "bg-success/15 text-success",
          )}
        >
          {rejected ? <X className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
          {rejected ? "Rejeitada" : pending ? "Proposta" : "Aprovada"}
        </span>

        {pending && !rejecting && (
          <div className="mt-0.5 flex items-center gap-1">
            {onEdit && (
              <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-[11px]" onClick={onEdit}>
                <SquarePen className="h-3.5 w-3.5" /> Editar
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => setRejecting(true)}>
              Rejeitar
            </Button>
            <Button size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={onApprove}>
              <Check className="h-3.5 w-3.5" /> Aprovar
            </Button>
          </div>
        )}
        {!pending && (
          <div className="mt-0.5 flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground">
              {rejected ? decision.motivo : "Criada agora"}
            </span>
            {onUndo && (
              <button
                onClick={onUndo}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary transition-colors hover:text-primary/80"
              >
                <Undo2 className="h-3.5 w-3.5" /> Desfazer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── PrazosContent ─────────────────────────────────────────────────────────────

export interface PrazosContentProps {
  owner: PrazoOwner | null;
  /** Nome exibido em exports (PDF/Excel) — nome do fundo, ou o da Gestora. */
  ownerName?: string;
  /** Mostrado no lugar da tela quando `owner` é `null` (ex.: nenhum fundo selecionado ainda). */
  emptyOwnerMessage: string;
  /** Completa "Crie a primeira obrigação recorrente ___." — ex.: "deste fundo", "da Gestora". */
  emptyStateHint: string;
}

export function PrazosContent({ owner, ownerName, emptyOwnerMessage, emptyStateHint }: PrazosContentProps) {
  const { user } = useUser();
  const { members } = useTeamMembers();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<Categoria | "todos">("todos");
  const [statusFilter, setStatusFilter] = useState<
    "todos" | "PENDENTE" | "ATRASADO" | "CONCLUIDO" | "NAO_CUMPRIDA"
  >("todos");
  const [relatorioOpen, setRelatorioOpen] = useState(false);
  const [exportando, setExportando] = useState(false);
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());

  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<ObrigacaoFormInitial | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<InstanciaResponse | null>(null);

  // Deep-link from the Ativos tab: open "Nova obrigação" pre-filled, then clear
  // the nav state so switching back to this tab (or refresh) doesn't reopen it.
  // `documentoId`, when present, is linked back to the created obrigação once
  // the form saves (see handleCreated) — closing the loop so the document's
  // "Prazo" cell shows the obligation the user just created here.
  const location = useLocation();
  const navigate = useNavigate();
  const novaHandledRef = useRef(false);
  const [linkDocumentoId, setLinkDocumentoId] = useState<string | null>(null);
  useEffect(() => {
    const nova = (
      location.state as { novaObrigacao?: { prefill?: ObrigacaoFormInitial; documentoId?: string } } | null
    )?.novaObrigacao;
    if (nova && !novaHandledRef.current && owner != null) {
      novaHandledRef.current = true;
      setFormInitial(nova.prefill);
      setLinkDocumentoId(nova.documentoId ?? null);
      setFormOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, owner, navigate]);

  // Whether any obligation rules exist for this fund (drives isEmpty — independent of cycle)
  const obrigacoesQuery = useQuery({
    queryKey: owner ? prazoKeys.obrigacoes(owner) : ["prazos", "noop-ob"],
    queryFn: () => listObrigacoes(owner as PrazoOwner),
    enabled: owner != null,
  });

  // Deep-link from the Ativos tab: open an already-linked obrigação for
  // viewing/editing. Waits for the obrigações list to load since we need the
  // full rule (topico/categoria/tipo_prazo/etc.), not just the id passed in nav state.
  const verHandledRef = useRef(false);
  useEffect(() => {
    const ver = (location.state as { verObrigacao?: { obrigacaoId: string } } | null)?.verObrigacao;
    if (!ver || verHandledRef.current || owner == null || !obrigacoesQuery.data) return;
    const obrigacao = obrigacoesQuery.data.items.find((o) => o.id === ver.obrigacaoId);
    if (!obrigacao) return;
    verHandledRef.current = true;
    setFormInitial({
      id: obrigacao.id,
      topico: obrigacao.topico,
      observacao: obrigacao.observacao,
      categoria: obrigacao.categoria,
      tipo_prazo: obrigacao.tipo_prazo,
      parametros: obrigacao.parametros,
      antecedencia_alerta_dias: obrigacao.antecedencia_alerta_dias,
      recorrente: obrigacao.recorrente,
      intervalo_meses: obrigacao.intervalo_meses,
      responsaveis: obrigacao.responsaveis,
    });
    setFormOpen(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, owner, navigate, obrigacoesQuery.data]);

  // Current cycle (for the agenda list)
  const query = useQuery({
    queryKey: owner ? prazoKeys.instancias(owner) : ["prazos", "noop"],
    queryFn: () => listInstancias(owner as PrazoOwner),
    enabled: owner != null,
  });

  const instancias = query.data?.items ?? [];

  // Calendar cycle — may differ from current when user navigates forward/back
  const currentCiclo = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const calCiclo = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
  const isCurrentCiclo = calCiclo === currentCiclo;

  const calQuery = useQuery({
    queryKey: owner ? prazoKeys.instancias(owner, calCiclo) : ["prazos", "noop-cal"],
    queryFn: () => listInstancias(owner as PrazoOwner, calCiclo),
    enabled: owner != null && !isCurrentCiclo,
  });

  // Also fetch the NEXT cycle so cross-month tasks (e.g. "15 days before 10th business day
  // of next month") have their dot shown in the correct calendar month.
  const nextCalDate = new Date(calYear, calMonth + 1, 1);
  const calCicloNext = `${nextCalDate.getFullYear()}-${String(nextCalDate.getMonth() + 1).padStart(2, "0")}`;

  const calQueryNext = useQuery({
    queryKey: owner ? prazoKeys.instancias(owner, calCicloNext) : ["prazos", "noop-cal-next"],
    queryFn: () => listInstancias(owner as PrazoOwner, calCicloNext),
    enabled: owner != null,
  });

  const calInstancias = [
    ...(isCurrentCiclo ? instancias : (calQuery.data?.items ?? [])),
    ...(calQueryNext.data?.items ?? []),
  ];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: prazoKeys.all });
    queryClient.invalidateQueries({ queryKey: alertaKeys.all });
  };

  const concluirMut = useMutation({
    mutationFn: (i: InstanciaResponse) =>
      concluirInstancia(i.id, user?.id ?? "anon"),
    onSuccess: () => {
      invalidate();
      toast({ title: "Prazo concluído", description: "A obrigação foi marcada como cumprida." });
    },
    onError: (e: Error) => toast({ title: "Erro ao concluir", description: e.message, variant: "destructive" }),
  });

  const naoCumpridaMut = useMutation({
    mutationFn: (i: InstanciaResponse) =>
      marcarNaoCumprida(i.id, user?.id ?? "anon"),
    onSuccess: () => {
      invalidate();
      toast({ title: "Prazo não cumprido", description: "A obrigação saiu dos alertas sem ser dada como cumprida." });
    },
    onError: (e: Error) => toast({ title: "Erro ao marcar como não cumprida", description: e.message, variant: "destructive" }),
  });

  const reabrirMut = useMutation({
    mutationFn: (i: InstanciaResponse) => reabrirInstancia(i.id),
    onSuccess: () => {
      invalidate();
      toast({ title: "Prazo reaberto", description: "O prazo voltou a ficar em aberto." });
    },
    onError: (e: Error) => toast({ title: "Erro ao reabrir", description: e.message, variant: "destructive" }),
  });

  const gatilhoMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: string }) => registrarGatilho(id, data),
    onSuccess: () => {
      invalidate();
      toast({ title: "Gatilho registrado", description: "A data de vencimento foi calculada." });
    },
    onError: (e: Error) => toast({ title: "Erro ao registrar gatilho", description: e.message, variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (obrigacaoId: string) => deleteObrigacao(obrigacaoId),
    onSuccess: () => {
      invalidate();
      toast({ title: "Obrigação excluída", description: "O histórico de ciclos anteriores foi preservado." });
    },
    onError: (e: Error) => toast({ title: "Erro ao excluir", description: e.message, variant: "destructive" }),
  });

  const busy =
    concluirMut.isPending ||
    naoCumpridaMut.isPending ||
    reabrirMut.isPending ||
    gatilhoMut.isPending ||
    deleteMut.isPending;

  // Agenda shows the selected calendar cycle (not hardcoded to current month).
  // Cross-month items from the next cycle that fall within the calendar month are merged in.
  const agendaBase = isCurrentCiclo ? instancias : (calQuery.data?.items ?? []);
  const nextCycleItems = calQueryNext.data?.items ?? [];
  const crossMonthItems = nextCycleItems.filter((i) => {
    if (!i.data_vencimento) return false;
    const [y, m] = i.data_vencimento.split("-").map(Number);
    return y < calYear || (y === calYear && m <= calMonth + 1);
  });
  const allUpcoming = [...agendaBase, ...crossMonthItems].filter(
    (i, idx, arr) => arr.findIndex((x) => x.id === i.id) === idx
  );

  const toggleStatusFilter = (s: typeof statusFilter) =>
    setStatusFilter((prev) => (prev === s ? "todos" : s));

  // The same filters apply to the period report, so the spreadsheet matches what is on screen.
  const passaFiltros = (i: InstanciaResponse) =>
    (filter === "todos" || i.categoria === filter) &&
    (statusFilter === "todos" || i.status === statusFilter);
  const filtered = allUpcoming.filter(passaFiltros);

  const groups = useMemo(() => {
    const dias = (i: InstanciaResponse) =>
      i.data_vencimento ? daysFromTodayISO(i.data_vencimento) : Infinity;
    return [
      { id: "atrasado", label: "Pendentes", items: filtered.filter((i) => i.status === "ATRASADO") },
      { id: "gatilho", label: "Aguardando gatilho", items: filtered.filter((i) => i.status === "AGUARDANDO_GATILHO") },
      { id: "semana", label: "Esta semana", items: filtered.filter((i) => i.status === "PENDENTE" && dias(i) <= 7) },
      { id: "mes", label: "Próximos 30 dias", items: filtered.filter((i) => i.status === "PENDENTE" && dias(i) > 7 && dias(i) <= 30) },
      { id: "depois", label: "Mais adiante", items: filtered.filter((i) => i.status === "PENDENTE" && dias(i) > 30) },
      { id: "feito", label: "Concluídos recentemente", items: filtered.filter((i) => i.status === "CONCLUIDO") },
      { id: "nao-cumprida", label: "Não cumpridos", items: filtered.filter((i) => i.status === "NAO_CUMPRIDA") },
    ].filter((g) => g.items.length > 0);
  }, [filtered]);

  // KPIs (over the whole fund, unfiltered)
  const pendentes = allUpcoming.filter((i) => i.status === "PENDENTE").length;
  const atrasados = instancias.filter((i) => i.status === "ATRASADO").length;
  const concluidos = instancias.filter((i) => i.status === "CONCLUIDO").length;
  const naoCumpridos = instancias.filter((i) => i.status === "NAO_CUMPRIDA").length;
  const proxCandidates = allUpcoming.filter(
    (i) => i.status === "PENDENTE" && i.data_vencimento && daysFromTodayISO(i.data_vencimento) >= 0
  );
  // When everything in the current month is done, look ahead to the next cycle.
  const proxSource =
    proxCandidates.length > 0
      ? proxCandidates
      : nextCycleItems.filter((i) => i.status === "PENDENTE" && i.data_vencimento);
  const prox = proxSource.sort(
    (a, b) => daysFromTodayISO(a.data_vencimento!) - daysFromTodayISO(b.data_vencimento!)
  )[0];
  const proxDias = prox ? daysFromTodayISO(prox.data_vencimento!) : null;

  const handlePrevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
    else setCalMonth((m) => m - 1);
  };
  const handleNextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
    else setCalMonth((m) => m + 1);
  };

  const openCreate = () => { setFormInitial(undefined); setFormOpen(true); };

  const vincularPrazoMut = useMutation({
    mutationFn: ({ documentoId, obrigacaoId }: { documentoId: string; obrigacaoId: string }) =>
      vincularPrazo(documentoId, obrigacaoId),
    onSuccess: () => {
      // O deep-link documento→prazo pode vir da aba Ativos (fundo) ou de
      // Documentos da Gestora — invalida só a query do dono certo.
      if (owner?.fundo_id != null) {
        queryClient.invalidateQueries({ queryKey: documentoKeys.byFundo(owner.fundo_id) });
      } else if (owner?.gestora_id != null) {
        queryClient.invalidateQueries({ queryKey: documentoKeys.byGestora(owner.gestora_id) });
      }
    },
    onError: (e: Error) =>
      toast({ title: "Prazo criado, mas não vinculado ao documento", description: e.message, variant: "destructive" }),
  });

  const handleCreated = (obrigacao: ObrigacaoResponse, ciclo: string) => {
    const [y, m] = ciclo.split("-").map(Number);
    setCalYear(y);
    setCalMonth(m - 1);
    if (linkDocumentoId) {
      vincularPrazoMut.mutate({ documentoId: linkDocumentoId, obrigacaoId: obrigacao.id });
      setLinkDocumentoId(null);
    }
  };
  const openEdit = (i: InstanciaResponse) => {
    setFormInitial({
      id: i.obrigacao_id,
      topico: i.topico,
      observacao: i.observacao,
      categoria: i.categoria,
      tipo_prazo: i.tipo_prazo,
      parametros: i.parametros,
      antecedencia_alerta_dias: i.antecedencia_alerta_dias,
      recorrente: i.recorrente,
      intervalo_meses: i.intervalo_meses,
      responsaveis: i.responsaveis,
    });
    setFormOpen(true);
  };

  const ciclo = instancias[0]?.ciclo ?? new Date().toISOString().slice(0, 7);
  const safeName = (ownerName || "fundo").replace(/[^\w-]+/g, "_");

  const doExportPdf = () =>
    exportPrazosPdf(filtered, `prazos_${safeName}_${ciclo}`, ownerName || "Fundo", ciclo).catch((e) =>
      toast({ title: "Erro ao exportar PDF", description: String(e), variant: "destructive" })
    );
  // Who concluded or marked an instance is stored as the Clerk id: shown by name when the
  // person is in the organization, by the id otherwise.
  const nomeDoUsuario = (id: string) => members.find((m) => m.id === id)?.nome ?? id;
  const doExportExcel = async (de: string, ate: string) => {
    setExportando(true);
    try {
      const relatorio = await getRelatorio(owner as PrazoOwner, de, ate);
      const periodo = de === ate ? de : `${de}_a_${ate}`;
      await exportRelatorioExcel(
        relatorio.items.filter(passaFiltros),
        nomeDoUsuario,
        `prazos_${safeName}_${periodo}`
      );
      setRelatorioOpen(false);
    } catch (e) {
      toast({ title: "Erro ao exportar Excel", description: String(e), variant: "destructive" });
    } finally {
      setExportando(false);
    }
  };

  // ── States: no owner / loading / error ──────────────────────────────────────

  if (owner == null) {
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">
        {emptyOwnerMessage}
      </p>
    );
  }

  if (query.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando prazos…
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-destructive">Não foi possível carregar os prazos.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => query.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  const isEmpty = (obrigacoesQuery.data?.total ?? 0) === 0;

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={openCreate}>
            <Plus className="mr-1 h-4 w-4" /> Nova obrigação
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={doExportPdf} disabled={filtered.length === 0}>
            <FileDown className="mr-1 h-4 w-4" /> PDF
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRelatorioOpen(true)} disabled={isEmpty}>
            <SheetIcon className="mr-1 h-4 w-4" /> Excel
          </Button>
        </div>
      </div>

      {isEmpty ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">Nenhuma obrigação cadastrada</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Crie a primeira obrigação recorrente {emptyStateHint}.
          </p>
          <Button size="sm" className="mt-4" onClick={openCreate}>
            <Plus className="mr-1 h-4 w-4" /> Criar obrigação
          </Button>
        </div>
      ) : (
        <>
          {/* KPI cards */}
          <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => toggleStatusFilter("PENDENTE")}
              className={cn(
                "rounded-lg border px-4 py-3.5 text-left transition-colors hover:bg-card/80",
                statusFilter === "PENDENTE"
                  ? "border-primary/60 bg-primary/10 ring-1 ring-primary/30"
                  : "border-border bg-card/50"
              )}
            >
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Próximo prazo</div>
              <div className="mt-2 flex items-baseline gap-1.5 text-2xl font-semibold tabular-nums">
                {proxDias != null ? proxDias : "—"}
                {proxDias != null && <small className="text-sm font-normal text-muted-foreground">{proxDias === 1 ? "dia" : "dias"}</small>}
              </div>
              <div className="mt-1.5 truncate text-[11px] text-muted-foreground">{prox ? prox.topico : "—"}</div>
            </button>

            <button
              type="button"
              onClick={() => toggleStatusFilter("PENDENTE")}
              className={cn(
                "rounded-lg border px-4 py-3.5 text-left transition-colors hover:bg-card/80",
                statusFilter === "PENDENTE"
                  ? "border-primary/60 bg-primary/10 ring-1 ring-primary/30"
                  : "border-border bg-card/50"
              )}
            >
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Em aberto</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{pendentes}</div>
              <div className="mt-1.5 text-[11px] text-muted-foreground">aguardando ação</div>
            </button>

            <button
              type="button"
              onClick={() => toggleStatusFilter("ATRASADO")}
              className={cn(
                "rounded-lg border px-4 py-3.5 text-left transition-colors",
                statusFilter === "ATRASADO"
                  ? "border-destructive/60 bg-destructive/10 ring-1 ring-destructive/30"
                  : atrasados > 0
                  ? "border-destructive/40 bg-destructive/5 hover:bg-destructive/10"
                  : "border-border bg-card/50 hover:bg-card/80"
              )}
            >
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Pendentes</div>
              <div className={cn("mt-2 text-2xl font-semibold tabular-nums", atrasados > 0 && "text-destructive")}>{atrasados}</div>
              <div className="mt-1.5 text-[11px] text-muted-foreground">requer atenção</div>
            </button>

            <button
              type="button"
              onClick={() => toggleStatusFilter("CONCLUIDO")}
              className={cn(
                "rounded-lg border px-4 py-3.5 text-left transition-colors hover:bg-card/80",
                statusFilter === "CONCLUIDO"
                  ? "border-primary/60 bg-primary/10 ring-1 ring-primary/30"
                  : "border-border bg-card/50"
              )}
            >
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Concluídos no mês</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{concluidos}</div>
              <div className="mt-1.5 text-[11px] text-muted-foreground">entregues no prazo</div>
            </button>

            <button
              type="button"
              onClick={() => toggleStatusFilter("NAO_CUMPRIDA")}
              className={cn(
                "rounded-lg border px-4 py-3.5 text-left transition-colors hover:bg-card/80",
                statusFilter === "NAO_CUMPRIDA"
                  ? "border-primary/60 bg-primary/10 ring-1 ring-primary/30"
                  : "border-border bg-card/50"
              )}
            >
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Não cumpridos no mês</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{naoCumpridos}</div>
              <div className="mt-1.5 text-[11px] text-muted-foreground">fora dos alertas</div>
            </button>
          </div>

          {/* Category filters */}
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              onClick={() => setFilter("todos")}
              className={cn(
                "inline-flex items-center rounded-full border border-border px-3.5 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:bg-accent",
                filter === "todos" && "border-border/80 bg-accent text-foreground"
              )}
            >
              Todos
            </button>
            {CAT_ORDER.map((key) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:bg-accent",
                  filter === key && "border-border/80 bg-accent text-foreground"
                )}
              >
                <i className="h-2 w-2 rounded-full" style={{ background: CAT_META[key].color }} />
                {CAT_META[key].label}
              </button>
            ))}
          </div>

          {/* Main layout: agenda + calendar */}
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1fr_280px]">
            <div className="space-y-6">
              {groups.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">Nenhum prazo nesta categoria.</p>
              )}
              {groups.map((g) => (
                <div key={g.id}>
                  <div className="mb-2.5 flex items-center gap-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{g.label}</span>
                    <div className="h-px flex-1 bg-border" />
                    <span className="font-mono text-[11px] text-muted-foreground">{g.items.length}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {g.items.map((inst) => (
                      <PrazoItem
                        key={inst.id}
                        inst={inst}
                        busy={busy}
                        onConcluir={(i) => concluirMut.mutate(i)}
                        onNaoCumprida={(i) => naoCumpridaMut.mutate(i)}
                        onReabrir={(i) => reabrirMut.mutate(i)}
                        onEditar={openEdit}
                        onExcluir={(i) => setDeleteTarget(i)}
                        onGatilho={(i, data) => gatilhoMut.mutate({ id: i.id, data })}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <MiniCalendar
              instancias={calInstancias}
              year={calYear}
              month={calMonth}
              onPrev={handlePrevMonth}
              onNext={handleNextMonth}
              onGoTo={(y, m) => { setCalYear(y); setCalMonth(m); }}
            />
          </div>
        </>
      )}

      {/* Create / edit dialog */}
      <ObrigacaoFormDialog
        owner={owner}
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={formInitial}
        onCreated={handleCreated}
      />

      <RelatorioDialog
        open={relatorioOpen}
        onOpenChange={setRelatorioOpen}
        ciclo={calCiclo}
        busy={exportando}
        onExport={doExportExcel}
      />

      {/* Delete confirmation */}
      <AlertDialog open={deleteTarget != null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir “{deleteTarget?.topico}”?</AlertDialogTitle>
            <AlertDialogDescription>
              A obrigação deixará de aparecer na lista e nos alertas. O histórico de
              ciclos anteriores (instâncias já concluídas) é preservado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteTarget) deleteMut.mutate(deleteTarget.obrigacao_id);
                setDeleteTarget(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
