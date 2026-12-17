import { describe, expect, it } from "vitest";

import type { InstanciaRelatorioResponse } from "@/lib/api/prazoService";
import { toRelatorioRows } from "./prazoExport";

function instancia(over: Partial<InstanciaRelatorioResponse>): InstanciaRelatorioResponse {
  return {
    id: "i1",
    obrigacao_id: "o1",
    fundo_id: 1,
    gestora_id: null,
    topico: "Pagamento de juros",
    categoria: "RECEBIVEL",
    tipo_prazo: "DIA_FIXO",
    parametros: { dia: 5 },
    antecedencia_alerta_dias: 3,
    recorrente: true,
    intervalo_meses: 1,
    ciclo: "2026-10",
    data_vencimento: "2026-10-05",
    data_evento_gatilho: null,
    status: "ATRASADO",
    concluido_por: null,
    concluido_em: null,
    nao_cumprida_por: null,
    nao_cumprida_em: null,
    observacao: null,
    responsaveis: [{ id: "u9", nome: "Ana Lima" }],
    notas: [],
    ...over,
  };
}

const nomes: Record<string, string> = { user_1: "Bruno Melo" };
const nome = (id: string) => nomes[id] ?? id;

describe("toRelatorioRows", () => {
  it("names who marked an instance as not fulfilled, and when", () => {
    const [row] = toRelatorioRows(
      [instancia({ status: "NAO_CUMPRIDA", nao_cumprida_por: "user_1", nao_cumprida_em: "2026-10-08T14:00:00" })],
      nome
    );

    expect(row[0]).toBe("2026-10");
    expect(row[7]).toBe("Não cumprida");
    expect(row[8]).toBe("Bruno Melo");
    expect(row[9]).toBe("08/10/2026");
  });

  it("falls back to the user id when the name is unknown", () => {
    const [row] = toRelatorioRows(
      [instancia({ status: "CONCLUIDO", concluido_por: "user_x", concluido_em: "2026-10-04T09:00:00" })],
      nome
    );

    expect(row[7]).toBe("Concluído");
    expect(row[8]).toBe("user_x");
  });

  it("puts the notes in one cell, oldest first, with date and author", () => {
    const [row] = toRelatorioRows(
      [
        instancia({
          notas: [
            { id: "n2", instancia_id: "i1", ciclo: "2026-10", content: "segue sem pagar", created_by: "Ana", created_at: "2026-10-20T10:00:00", updated_at: null },
            { id: "n1", instancia_id: "i1", ciclo: "2026-10", content: "cobrado", created_by: null, created_at: "2026-10-06T10:00:00", updated_at: null },
          ],
        }),
      ],
      nome
    );

    expect(row[10]).toBe("06/10/2026: cobrado\n20/10/2026 Ana: segue sem pagar");
  });

  it("leaves who and when empty for an open instance", () => {
    const [row] = toRelatorioRows([instancia({})], nome);

    expect(row[7]).toBe("Pendente");
    expect(row.slice(8, 11)).toEqual(["", "", ""]);
  });
});
