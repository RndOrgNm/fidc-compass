import type { Categoria, ObrigacaoResponse } from "@/lib/api/prazoService";

/**
 * Shared types for the connector agent's proposals.
 *
 * Mapped from the funds-pipeline `proposta` fields by `lib/api/propostaMapper`;
 * the components here don't know where the data comes from.
 */

export interface PropostaFonte {
  /** Short source label — e.g. "Cláusula 4.2 · índice e data-base". */
  trecho: string;
  /** First page the source covers; null for Word, which has no pages. */
  page: number | null;
  /** Last page the source covers, when it spans more than one. */
  pageEnd?: number | null;
  /** Quoted excerpt, shown next to the page when the document is opened. */
  texto: string;
  /** Id of the document chunk the agent cited (e.g. "c12"). */
  chunkId?: string;
}

export type PropostaDecisao =
  | { tipo: "aprovada" }
  | { tipo: "rejeitada"; motivo: string };

export interface PropostaArquivo {
  nome: string;
  paginas: number;
}

/**
 * Proposal linking a candidate file to a row that already exists in
 * `DocumentTable` (a document owed, pending or not, by an Ativo/Fundo).
 */
export interface PropostaDocumento {
  id: string;
  /** id of the `DocumentoResponse` (real table row) this proposal would complete. */
  documentoId: string;
  arquivo: PropostaArquivo;
  /** When the agent proposed it (ISO), for the newest-first order of the tab. */
  propostoEm?: string;
  /** Link to the source file in the OneDrive: with the file name, what tells two source files apart. */
  onedriveUrl?: string | null;
  /** Reference period the proposal would assign to the document. */
  periodoReferencia?: string;
  confianca: "alta" | "media" | "baixa";
  raciocinio: string;
  fontes: PropostaFonte[];
}

/**
 * Proposal to create a new obligation (Prazo) from reading a source document.
 * The `sugestao` fields are a loose subset of `ObrigacaoFormInitial`'s fields
 * — the reject/approve flow doesn't create the obligation itself, it only
 * proposes the values.
 */
export interface PropostaPrazo {
  id: string;
  arquivo: PropostaArquivo;
  /** When the agent proposed it (ISO), for the newest-first order of the tab. */
  propostoEm?: string;
  /** Where the source file can be downloaded from, when the agent proposed it with one. */
  fileUrl?: string | null;
  /** Link to the source file in the OneDrive. */
  onedriveUrl?: string | null;
  /** The obligation record behind the proposal, for the edit form. */
  obrigacao?: ObrigacaoResponse;
  sugestao: {
    topico: string;
    categoria: Categoria;
    /** Proposed due date (ISO yyyy-mm-dd), when the source document states one. */
    dataVencimento?: string;
    observacao?: string;
    responsaveis?: string[];
  };
  raciocinio: string;
  fontes: PropostaFonte[];
}
