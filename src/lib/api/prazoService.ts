import { FUNDS_API_BASE_URL } from "./config";

// ── Domain enums (mirror funds-pipeline src/api/models/enums.py) ──────────────

export type Categoria = "REGULATORIO" | "OPERACIONAL" | "RECEBIVEL" | "COTISTA";

export type TipoPrazo =
  | "DIA_FIXO"
  | "DIA_UTIL"
  | "DIAS_ANTES_DU"
  | "DIAS_APOS_EVENTO"
  | "FINAL_DO_MES";

export type PrazoStatus =
  | "PENDENTE"
  | "ATRASADO"
  | "AGUARDANDO_GATILHO"
  | "CONCLUIDO"
  | "NAO_CUMPRIDA";

// ── Owner (exclusive arc: um fundo OU a Gestora, nunca os dois) ────────────────

export type PrazoOwner = { fundo_id: number; gestora_id?: undefined } | { fundo_id?: undefined; gestora_id: string };

// ── Response shapes ───────────────────────────────────────────────────────────

export interface ResponsavelInfo {
  id: string;
  nome: string;
  email?: string | null;
}

export interface ObrigacaoResponse {
  id: string;
  fundo_id: number | null;
  gestora_id: string | null;
  topico: string;
  categoria: Categoria;
  tipo_prazo: TipoPrazo;
  parametros: Record<string, number>;
  antecedencia_alerta_dias: number;
  ativa: boolean;
  recorrente: boolean;
  intervalo_meses: number;
  criado_por: string | null;
  criado_em: string;
  observacao?: string | null;
  responsaveis: ResponsavelInfo[];
  responsavel_id?: string | null;
  responsavel_nome?: string | null;
  responsavel_email?: string | null;
  proposta?: boolean;
  raciocinio?: string | null;
  fontes?: unknown[] | null;
  confianca?: "alta" | "media" | "baixa" | null;
  proposto_em?: string | null;
  /** The OneDrive file a proposal came from, copied when it was proposed. */
  arquivo_origem_nome?: string | null;
  download_url?: string | null;
  onedrive_url?: string | null;
}

export interface ObrigacaoListResponse {
  items: ObrigacaoResponse[];
  total: number;
}

export interface InstanciaResponse {
  id: string;
  obrigacao_id: string;
  fundo_id: number | null;
  gestora_id: string | null;
  topico: string;
  categoria: Categoria;
  tipo_prazo: TipoPrazo;
  parametros: Record<string, number>;
  antecedencia_alerta_dias: number;
  recorrente: boolean;
  intervalo_meses: number;
  ciclo: string;
  data_vencimento: string | null;
  data_evento_gatilho: string | null;
  status: PrazoStatus;
  concluido_por: string | null;
  concluido_em: string | null;
  /** Marked as not fulfilled: closed like a concluded one (no more alerts), kept apart from it. */
  nao_cumprida_por?: string | null;
  nao_cumprida_em?: string | null;
  observacao?: string | null;
  responsaveis: ResponsavelInfo[];
  responsavel_id?: string | null;
  responsavel_nome?: string | null;
  responsavel_email?: string | null;
}

export interface InstanciaListResponse {
  items: InstanciaResponse[];
  total: number;
}

/** A note of one of an obligation's instances, with that instance's cycle. */
export interface NotaHistoricoResponse {
  id: string;
  instancia_id: string;
  ciclo: string;
  content: string;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface NotaHistoricoListResponse {
  items: NotaHistoricoResponse[];
  total: number;
}

export interface InstanciaRelatorioResponse extends InstanciaResponse {
  notas: NotaHistoricoResponse[];
}

export interface RelatorioPrazosResponse {
  de: string;
  ate: string;
  items: InstanciaRelatorioResponse[];
  total: number;
}

export interface AlertaResponse extends InstanciaResponse {
  lido: boolean;
}

export interface AlertasListResponse {
  items: AlertaResponse[];
  total: number;
  unread_count: number;
}

export interface ReconcileResponse {
  ciclo: string;
  criadas: number;
  existentes: number;
}

export interface AssignmentNotifResponse {
  id: string;
  obrigacao_id: string;
  fundo_id: number | null;
  gestora_id: string | null;
  topico: string;
  assigned_by_nome: string;
  criado_em: string;
  lido_em: string | null;
}

export interface AssignmentNotifListResponse {
  items: AssignmentNotifResponse[];
  total: number;
  unread_count: number;
}

// ── Request shapes ────────────────────────────────────────────────────────────

export type ObrigacaoCreateRequest = PrazoOwner & {
  topico: string;
  categoria: Categoria;
  tipo_prazo: TipoPrazo;
  parametros: Record<string, number>;
  antecedencia_alerta_dias: number;
  recorrente?: boolean;
  intervalo_meses?: number;
  criado_por?: string;
  criado_por_nome?: string;
  observacao?: string;
  responsaveis: ResponsavelInfo[];
  ciclo_inicial?: string; // "YYYY-MM"; defaults to current month on the server
};

export interface ObrigacaoUpdateRequest {
  topico?: string;
  categoria?: Categoria;
  tipo_prazo?: TipoPrazo;
  parametros?: Record<string, number>;
  antecedencia_alerta_dias?: number;
  recorrente?: boolean;
  intervalo_meses?: number;
  observacao?: string;
  responsaveis?: ResponsavelInfo[];
  atualizado_por?: string;
  atualizado_por_nome?: string;
}

// ── Fetch helper ──────────────────────────────────────────────────────────────

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = "Ocorreu um erro";
    try {
      const errorData = await response.json();
      errorMessage =
        typeof errorData.detail === "string"
          ? errorData.detail
          : errorData.detail?.[0]?.msg || errorMessage;
    } catch {
      errorMessage = response.statusText || `HTTP ${response.status}`;
    }
    throw new Error(errorMessage);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

const JSON_HEADERS = { "Content-Type": "application/json" };

// ── Obrigações ────────────────────────────────────────────────────────────────

function ownerParams(owner: PrazoOwner): URLSearchParams {
  return new URLSearchParams(
    owner.fundo_id != null
      ? { fundo_id: String(owner.fundo_id) }
      : { gestora_id: owner.gestora_id }
  );
}

/** The owner's rules. Pending proposals of the Agent are left out unless `includeProposals`:
 * only the Propostas tab asks for them. */
export async function listObrigacoes(
  owner: PrazoOwner,
  options: { includeProposals?: boolean } = {}
): Promise<ObrigacaoListResponse> {
  const params = ownerParams(owner);
  if (options.includeProposals) params.set("include_proposals", "true");
  const url = `${FUNDS_API_BASE_URL}/prazos/obrigacoes?${params.toString()}`;
  return handleResponse<ObrigacaoListResponse>(await fetch(url));
}

export async function createObrigacao(
  data: ObrigacaoCreateRequest
): Promise<ObrigacaoResponse> {
  const response = await fetch(`${FUNDS_API_BASE_URL}/prazos/obrigacoes`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(data),
  });
  return handleResponse<ObrigacaoResponse>(response);
}

export async function updateObrigacao(
  id: string,
  data: ObrigacaoUpdateRequest
): Promise<ObrigacaoResponse> {
  const response = await fetch(`${FUNDS_API_BASE_URL}/prazos/obrigacoes/${id}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(data),
  });
  return handleResponse<ObrigacaoResponse>(response);
}

export async function aprovarPropostaObrigacao(
  id: string,
  confirmadoPor: string
): Promise<ObrigacaoResponse> {
  const response = await fetch(`${FUNDS_API_BASE_URL}/prazos/obrigacoes/${id}/proposta/aprovar`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ confirmado_por: confirmadoPor }),
  });
  return handleResponse<ObrigacaoResponse>(response);
}

export async function rejeitarPropostaObrigacao(
  id: string,
  motivo?: string
): Promise<ObrigacaoResponse> {
  const response = await fetch(`${FUNDS_API_BASE_URL}/prazos/obrigacoes/${id}/proposta/rejeitar`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ motivo }),
  });
  return handleResponse<ObrigacaoResponse>(response);
}

export async function deleteObrigacao(id: string): Promise<void> {
  const response = await fetch(`${FUNDS_API_BASE_URL}/prazos/obrigacoes/${id}`, {
    method: "DELETE",
  });
  await handleResponse<void>(response);
}

// ── Instâncias ────────────────────────────────────────────────────────────────

export async function listInstancias(
  owner: PrazoOwner,
  ciclo?: string
): Promise<InstanciaListResponse> {
  const params = ownerParams(owner);
  if (ciclo) params.set("ciclo", ciclo);
  const url = `${FUNDS_API_BASE_URL}/prazos/instancias?${params.toString()}`;
  return handleResponse<InstanciaListResponse>(await fetch(url));
}

export async function concluirInstancia(
  instanciaId: string,
  usuarioId: string
): Promise<InstanciaResponse> {
  const response = await fetch(
    `${FUNDS_API_BASE_URL}/prazos/instancias/${instanciaId}/concluir`,
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ usuario_id: usuarioId }) }
  );
  return handleResponse<InstanciaResponse>(response);
}

export async function marcarNaoCumprida(
  instanciaId: string,
  usuarioId: string
): Promise<InstanciaResponse> {
  const response = await fetch(
    `${FUNDS_API_BASE_URL}/prazos/instancias/${instanciaId}/nao-cumprida`,
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ usuario_id: usuarioId }) }
  );
  return handleResponse<InstanciaResponse>(response);
}

export async function reabrirInstancia(
  instanciaId: string
): Promise<InstanciaResponse> {
  const response = await fetch(
    `${FUNDS_API_BASE_URL}/prazos/instancias/${instanciaId}/reabrir`,
    { method: "POST", headers: JSON_HEADERS }
  );
  return handleResponse<InstanciaResponse>(response);
}

export async function registrarGatilho(
  instanciaId: string,
  dataEvento: string
): Promise<InstanciaResponse> {
  const response = await fetch(
    `${FUNDS_API_BASE_URL}/prazos/instancias/${instanciaId}/gatilho`,
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ data_evento: dataEvento }) }
  );
  return handleResponse<InstanciaResponse>(response);
}

// ── Histórico de notas e relatório ────────────────────────────────────────────

/** The notes of every cycle of an obligation, newest first. */
export async function listNotasObrigacao(obrigacaoId: string): Promise<NotaHistoricoListResponse> {
  const url = `${FUNDS_API_BASE_URL}/prazos/obrigacoes/${obrigacaoId}/notas`;
  return handleResponse<NotaHistoricoListResponse>(await fetch(url));
}

/** The owner's instances from cycle `de` to cycle `ate` ("YYYY-MM", inclusive), with notes. */
export async function getRelatorio(
  owner: PrazoOwner,
  de: string,
  ate: string
): Promise<RelatorioPrazosResponse> {
  const params = ownerParams(owner);
  params.set("de", de);
  params.set("ate", ate);
  const url = `${FUNDS_API_BASE_URL}/prazos/relatorio?${params.toString()}`;
  return handleResponse<RelatorioPrazosResponse>(await fetch(url));
}

// ── Alertas ───────────────────────────────────────────────────────────────────

export async function listAlertas(
  usuarioId: string
): Promise<AlertasListResponse> {
  const url = `${FUNDS_API_BASE_URL}/prazos/alertas?usuario_id=${encodeURIComponent(usuarioId)}`;
  return handleResponse<AlertasListResponse>(await fetch(url));
}

export async function marcarAlertaLido(
  instanciaId: string,
  usuarioId: string
): Promise<void> {
  const response = await fetch(
    `${FUNDS_API_BASE_URL}/prazos/alertas/${instanciaId}/ler`,
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ usuario_id: usuarioId }) }
  );
  await handleResponse<void>(response);
}

export async function listAssignmentNotifs(
  usuarioId: string
): Promise<AssignmentNotifListResponse> {
  const url = `${FUNDS_API_BASE_URL}/prazos/alertas/assignments?usuario_id=${encodeURIComponent(usuarioId)}`;
  return handleResponse<AssignmentNotifListResponse>(await fetch(url));
}

export async function markAssignmentRead(notifId: string): Promise<void> {
  const response = await fetch(
    `${FUNDS_API_BASE_URL}/prazos/alertas/assignments/${notifId}/ler`,
    { method: "POST" }
  );
  await handleResponse<void>(response);
}

// ── Reconcile (manual fallback; normally fired by the orchestrator) ───────────

export async function reconcile(ciclo?: string): Promise<ReconcileResponse> {
  const qs = ciclo ? `?ciclo=${ciclo}` : "";
  const response = await fetch(`${FUNDS_API_BASE_URL}/prazos/reconcile${qs}`, {
    method: "POST",
  });
  return handleResponse<ReconcileResponse>(response);
}
