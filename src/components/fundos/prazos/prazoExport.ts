import type { InstanciaRelatorioResponse, InstanciaResponse } from "@/lib/api/prazoService";
import { CAT_META, TIPO_LABEL, STATUS_META, displayStatus, formatVencBr } from "./prazoMeta";

const RELATORIO_HEADERS = [
  "Ciclo", "Tópico", "Observação", "Responsável", "Categoria", "Tipo", "Vencimento", "Situação",
  "Concluída / não cumprida por", "Em", "Notas",
];

/** "2026-11-06T10:00:00" → "06/11/2026"; null → "". */
function formatDataHoraBr(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : "";
}

/** One row per instance of the period report. `nome` turns a Clerk user id into a name (who
 * concluded or marked the instance is stored as the id); the notes go in one cell, oldest
 * first, each with its date and author. */
export function toRelatorioRows(
  items: InstanciaRelatorioResponse[],
  nome: (userId: string) => string
): string[][] {
  return items.map((i) => {
    const quem = i.concluido_por ?? i.nao_cumprida_por;
    const notas = [...i.notas]
      .reverse()
      .map((n) => `${formatDataHoraBr(n.created_at)}${n.created_by ? ` ${n.created_by}` : ""}: ${n.content}`)
      .join("\n");
    return [
      i.ciclo,
      i.topico,
      i.observacao ?? "",
      (i.responsaveis ?? []).map((r) => r.nome).join(", "),
      CAT_META[i.categoria].label,
      TIPO_LABEL[i.tipo_prazo],
      formatVencBr(i.data_vencimento),
      STATUS_META[displayStatus(i)].label,
      quem ? nome(quem) : "",
      formatDataHoraBr(i.concluido_em ?? i.nao_cumprida_em),
      notas,
    ];
  });
}

export async function exportRelatorioExcel(
  items: InstanciaRelatorioResponse[],
  nome: (userId: string) => string,
  filename: string
): Promise<void> {
  const { utils, writeFile } = await import("xlsx");
  const ws = utils.aoa_to_sheet([RELATORIO_HEADERS, ...toRelatorioRows(items, nome)]);
  ws["!cols"] = [
    { wch: 9 }, { wch: 36 }, { wch: 30 }, { wch: 22 }, { wch: 14 }, { wch: 22 }, { wch: 13 },
    { wch: 20 }, { wch: 24 }, { wch: 12 }, { wch: 60 },
  ];
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, "Prazos");
  writeFile(wb, `${filename}.xlsx`);
}

const HEADERS = ["Tópico", "Observação", "Responsável", "Categoria", "Tipo", "Vencimento", "Status"];

function toRows(instancias: InstanciaResponse[]): string[][] {
  return instancias.map((i) => [
    i.topico,
    i.observacao ?? "",
    (i.responsaveis ?? []).map((r) => r.nome).join(", "),
    CAT_META[i.categoria].label,
    TIPO_LABEL[i.tipo_prazo],
    formatVencBr(i.data_vencimento),
    STATUS_META[displayStatus(i)].label,
  ]);
}

export async function exportPrazosPdf(
  instancias: InstanciaResponse[],
  filename: string,
  fundName: string,
  ciclo: string
): Promise<void> {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  doc.setFontSize(13);
  doc.text(`Calendário de obrigações — ${fundName}`, 14, 14);
  doc.setFontSize(9);
  doc.setTextColor(120);
  const geradoEm = new Date().toLocaleDateString("pt-BR");
  doc.text(`Ciclo ${ciclo} · gerado em ${geradoEm}`, 14, 20);

  autoTable(doc, {
    head: [HEADERS],
    body: toRows(instancias),
    startY: 26,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [122, 52, 31], textColor: 255 },
    alternateRowStyles: { fillColor: [243, 244, 246] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${filename}.pdf`);
}
