import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PropostasContent, type DocumentoProposalEntry } from "./PropostasContent";

// The obligation form pulls in Clerk, react-query and the team list; what matters here is
// only that it is opened with the proposal's record.
const formDialog = vi.hoisted(() => vi.fn());
vi.mock("@/components/fundos/prazos/ObrigacaoFormDialog", () => ({
  ObrigacaoFormDialog: (props: unknown) => {
    formDialog(props);
    return null;
  },
}));
// The chat of a proposal asks the service which thread made it; here it only records what it was
// given, so these tests make no request.
const proposalChat = vi.hoisted(() => vi.fn());
vi.mock("@/components/fundos/propostas/ProposalChat", () => ({
  ProposalChat: (props: { proposal: unknown }) => {
    proposalChat(props.proposal);
    return null;
  },
}));
import type { DocumentoResponse } from "@/lib/api/documentoService";
import type { PropostaPrazo } from "@/types/propostas";

const doc: DocumentoResponse = {
  id: "doc-1",
  ativo_id: "ativo-1",
  tipo: "contrato_social",
  cadencia: "mensal",
  periodo_referencia: null,
  status: "pendente",
  vigente_desde: null,
  criado_em: "2026-01-01T00:00:00Z",
  atualizado_em: "2026-01-01T00:00:00Z",
};

const documentoProposals: DocumentoProposalEntry[] = [
  {
    doc,
    contextName: "Imóvel Alpha",
    proposta: {
      id: "doc-prop-1",
      documentoId: "doc-1",
      arquivo: { nome: "Contrato_Social_2026.pdf", paginas: 12 },
      confianca: "alta",
      raciocinio: "Razão social e CNPJ coincidem com o ativo.",
      fontes: [{ trecho: "Identificação", page: 1, texto: "CNPJ 41.208.553/0001-10" }],
    },
  },
];

const prazoProposals: PropostaPrazo[] = [
  {
    id: "prazo-prop-1",
    arquivo: { nome: "Contrato_Locacao_Aditivo_03.pdf", paginas: 8 },
    sugestao: { topico: "Reajuste anual do aluguel (IPCA)", categoria: "OPERACIONAL" },
    raciocinio: "A cláusula 4.2 fixa reajuste anual pelo IPCA.",
    fontes: [{ trecho: "Cláusula 4.2", page: 2, texto: "Reajuste anual pelo IPCA." }],
  },
];

describe("PropostasContent", () => {
  it("shows the empty state when there are no proposals", () => {
    render(<PropostasContent documentoProposals={[]} prazoProposals={[]} />);

    expect(screen.getByText("Nenhuma proposta pendente no momento.")).toBeInTheDocument();
  });

  it("has one tab per proposal kind, each with its count, showing one kind at a time", async () => {
    const user = userEvent.setup();
    render(<PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} />);

    expect(screen.getByRole("tab", { name: /ativos\s*1/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /prazos\s*1/i })).toBeInTheDocument();
    // Ativos is open: its card and reasoning are there, the Prazos ones are not.
    expect(screen.getByText("Imóvel Alpha")).toBeInTheDocument();
    expect(screen.getByText("Razão social e CNPJ coincidem com o ativo.")).toBeInTheDocument();
    expect(screen.queryByText("Reajuste anual do aluguel (IPCA)")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /prazos/i }));

    expect(screen.getByText("Reajuste anual do aluguel (IPCA)")).toBeInTheDocument();
    expect(screen.getByText("A cláusula 4.2 fixa reajuste anual pelo IPCA.")).toBeInTheDocument();
    expect(screen.queryByText("Imóvel Alpha")).not.toBeInTheDocument();
  });

  it("has a button to load the proposals again, which waits while the reload runs", async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const { rerender } = render(
      <PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} onRefresh={onRefresh} />,
    );

    await user.click(screen.getByRole("button", { name: "Atualizar propostas" }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    rerender(
      <PropostasContent
        documentoProposals={documentoProposals}
        prazoProposals={prazoProposals}
        onRefresh={onRefresh}
        refreshing
      />,
    );
    expect(screen.getByRole("button", { name: "Atualizar propostas" })).toBeDisabled();
  });

  it("keeps the button for the proposals apart from the OneDrive status, so it does not read as a way to refresh OneDrive", () => {
    render(
      <PropostasContent
        documentoProposals={documentoProposals}
        prazoProposals={prazoProposals}
        onRefresh={vi.fn()}
        lastSyncLabel="há 3 min"
      />,
    );
    const button = screen.getByRole("button", { name: "Atualizar propostas" });
    const status = screen.getByText("OneDrive verificado há 3 min");
    expect(button).not.toContainElement(status);
    expect(status.closest("button")).toBeNull();
    // the refresh icon is the button's alone: the status has its own
    expect(status.querySelector("svg.lucide-refresh-cw")).toBeNull();
    expect(button.querySelector("svg.lucide-refresh-cw")).not.toBeNull();
  });

  it("has no button to reload when it is not given a way to", () => {
    render(<PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} />);
    expect(screen.queryByRole("button", { name: "Atualizar propostas" })).not.toBeInTheDocument();
  });

  it("gives each proposal the chat of the row it is about: the document, or the obligation", async () => {
    const user = userEvent.setup();
    proposalChat.mockClear();
    render(<PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} />);

    expect(proposalChat).toHaveBeenCalledWith({ documentoId: "doc-1" });

    await user.click(screen.getByRole("tab", { name: /prazos/i }));

    expect(proposalChat).toHaveBeenCalledWith({ obrigacaoId: "prazo-prop-1" });
  });

  it("opens on Prazos when there are no document proposals", () => {
    render(<PropostasContent documentoProposals={[]} prazoProposals={prazoProposals} />);

    expect(screen.getByRole("tab", { name: /prazos/i })).toHaveAttribute("data-state", "active");
    expect(screen.getByText("Reajuste anual do aluguel (IPCA)")).toBeInTheDocument();
  });

  it("keeps the tab the reader chose when the list is reloaded", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} />,
    );

    await user.click(screen.getByRole("tab", { name: /prazos/i }));
    rerender(
      <PropostasContent documentoProposals={[...documentoProposals]} prazoProposals={[...prazoProposals]} />,
    );

    expect(screen.getByRole("tab", { name: /prazos/i })).toHaveAttribute("data-state", "active");
  });

  it("says so when the open tab has no proposals", async () => {
    const user = userEvent.setup();
    render(<PropostasContent documentoProposals={documentoProposals} prazoProposals={[]} />);

    await user.click(screen.getByRole("tab", { name: /prazos/i }));

    expect(screen.getByText("Nenhuma proposta de prazos no momento.")).toBeInTheDocument();
  });

  it("hides the reasoning block once a document proposal is decided, keeping the other tab intact", async () => {
    const user = userEvent.setup();
    render(<PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} />);

    await user.click(screen.getByRole("button", { name: /aprovar vínculo/i }));

    expect(screen.queryByText("Razão social e CNPJ coincidem com o ativo.")).not.toBeInTheDocument();
    expect(screen.getByText("Aprovada agora")).toBeInTheDocument();
    // The count is what is still pending: the decided card no longer counts.
    expect(screen.getByRole("tab", { name: /ativos\s*0/i })).toBeInTheDocument();
    // The Prazos tab's own proposal is untouched by the Ativos decision.
    await user.click(screen.getByRole("tab", { name: /prazos\s*1/i }));
    expect(screen.getByText("A cláusula 4.2 fixa reajuste anual pelo IPCA.")).toBeInTheDocument();
  });

  it("takes a saved decision off the tab and reloads the list", async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn().mockResolvedValue(undefined);
    const onChanged = vi.fn();
    render(
      <PropostasContent
        documentoProposals={documentoProposals}
        prazoProposals={prazoProposals}
        onApprove={onApprove}
        onReject={vi.fn()}
        onChanged={onChanged}
      />,
    );

    await user.click(screen.getByRole("button", { name: /aprovar vínculo/i }));

    expect(onApprove).toHaveBeenCalledWith("documento", "doc-prop-1");
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Imóvel Alpha")).not.toBeInTheDocument();
    expect(screen.queryByText("Aprovada agora")).not.toBeInTheDocument();
    expect(screen.getByText("Nenhuma proposta de ativos no momento.")).toBeInTheDocument();
  });

  it("has no Editar button unless the list can be reloaded after an edit", () => {
    render(<PropostasContent documentoProposals={documentoProposals} prazoProposals={prazoProposals} />);

    expect(screen.queryByRole("button", { name: /editar/i })).not.toBeInTheDocument();
  });

  it("edits a document proposal in a dialog and leaves it pending", async () => {
    const user = userEvent.setup();
    render(
      <PropostasContent
        documentoProposals={documentoProposals}
        prazoProposals={[]}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onChanged={() => {}}
      />,
    );

    await user.click(screen.getByRole("button", { name: /editar/i }));

    expect(screen.getByRole("heading", { name: "Editar proposta" })).toBeInTheDocument();
    // Opening the editor decides nothing: the approve button is still there, behind the modal.
    expect(screen.getByRole("button", { name: /aprovar vínculo/i, hidden: true })).toBeInTheDocument();
  });

  it("edits an obligation proposal in the obligation form, with the proposal's values", async () => {
    const user = userEvent.setup();
    const withRecord: PropostaPrazo[] = [
      {
        ...prazoProposals[0],
        obrigacao: { id: "ob-1", fundo_id: 51476870, topico: "Reajuste anual", categoria: "OPERACIONAL" } as never,
      },
    ];
    render(
      <PropostasContent
        documentoProposals={[]}
        prazoProposals={withRecord}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        onChanged={() => {}}
      />,
    );

    await user.click(screen.getByRole("button", { name: /editar/i }));

    expect(formDialog).toHaveBeenCalledTimes(1);
    expect(formDialog.mock.calls[0][0].initial).toMatchObject({ id: "ob-1", topico: "Reajuste anual" });
    expect(formDialog.mock.calls[0][0].owner).toEqual({ fundo_id: 51476870 });
  });

  it("always shows the OneDrive line: the time when known, a plain notice when not", () => {
    const { rerender } = render(
      <PropostasContent documentoProposals={[]} prazoProposals={[]} lastSyncLabel="há 12 minutos" />,
    );
    expect(screen.getByText("OneDrive verificado há 12 minutos")).toBeInTheDocument();

    rerender(<PropostasContent documentoProposals={[]} prazoProposals={[]} />);
    expect(screen.getByText("OneDrive: última verificação indisponível")).toBeInTheDocument();
    expect(screen.queryByText(/OneDrive verificado/)).not.toBeInTheDocument();
  });

  it("keeps the proposal pending and shows the error when saving fails", async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn().mockRejectedValue(new Error("documento não tem proposta pendente"));
    render(
      <PropostasContent
        documentoProposals={documentoProposals}
        prazoProposals={[]}
        onApprove={onApprove}
        onReject={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /aprovar vínculo/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("documento não tem proposta pendente");
    expect(screen.queryByText("Aprovada agora")).not.toBeInTheDocument();
    expect(screen.getByText("Razão social e CNPJ coincidem com o ativo.")).toBeInTheDocument();
  });

  it("saves an obligation approval under the obligation kind", async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn().mockResolvedValue(undefined);
    render(
      <PropostasContent
        documentoProposals={[]}
        prazoProposals={prazoProposals}
        onApprove={onApprove}
        onReject={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /aprovar/i }));

    expect(onApprove).toHaveBeenCalledWith("obrigacao", "prazo-prop-1");
  });

  it("offers the link to the original file in the OneDrive when the proposal has one", async () => {
    const user = userEvent.setup();
    const withLink: PropostaPrazo[] = [
      {
        ...prazoProposals[0],
        raciocinio: "A cláusula 4.2 fixa reajuste anual pelo IPCA [1].",
        onedriveUrl: "https://onedrive.example/aditivo.pdf",
      },
    ];
    render(<PropostasContent documentoProposals={[]} prazoProposals={withLink} />);

    await user.click(screen.getByRole("button", { name: /fonte 1/i }));

    expect(screen.getByRole("button", { name: /abrir no onedrive/i })).toBeInTheDocument();
  });

  it("has no OneDrive button when the proposal has no link", async () => {
    const user = userEvent.setup();
    const noLink: PropostaPrazo[] = [
      { ...prazoProposals[0], raciocinio: "A cláusula 4.2 fixa reajuste anual [1]." },
    ];
    render(<PropostasContent documentoProposals={[]} prazoProposals={noLink} />);

    await user.click(screen.getByRole("button", { name: /fonte 1/i }));

    expect(screen.queryByRole("button", { name: /abrir no onedrive/i })).not.toBeInTheDocument();
  });

  it("opens the source viewer on the cited text when the proposal has no file to draw", async () => {
    const user = userEvent.setup();
    const withMarker: DocumentoProposalEntry[] = [
      {
        ...documentoProposals[0],
        proposta: {
          ...documentoProposals[0].proposta,
          raciocinio: "Razão social e CNPJ coincidem com o ativo [1].",
        },
      },
    ];
    render(<PropostasContent documentoProposals={withMarker} prazoProposals={[]} />);

    await user.click(screen.getByRole("button", { name: /fonte 1/i }));

    // "Contrato_Social_2026.pdf" now appears twice (the table's file cell and
    // the opened Sheet's title) — assert on the Sheet-only caption instead.
    expect(screen.getByText(/CNPJ 41\.208\.553\/0001-10/)).toBeInTheDocument();
    expect(screen.getByText(/visualização do arquivo não está disponível/i)).toBeInTheDocument();
  });

  describe("with many proposals", () => {
    const prazo = (id: string, topico: string, arquivo: string, propostoEm: string): PropostaPrazo => ({
      id,
      arquivo: { nome: arquivo, paginas: 1 },
      propostoEm,
      sugestao: { topico, categoria: "OPERACIONAL" },
      raciocinio: `Raciocínio de ${topico}.`,
      fontes: [],
    });
    const prazos = [
      prazo("p-old", "Assembleia anual", "Acordo_de_Socios.pdf", "2026-12-01T10:00:00Z"),
      prazo("p-new", "Balancete mensal", "Balancete_2025.xlsx", "2026-12-14T15:28:00Z"),
      prazo("p-mid", "Prestação de contas", "Acordo_de_Socios.pdf", "2026-12-10T09:00:00Z"),
    ];

    it("groups them by source file, the newest file first and open, the others closed", () => {
      render(<PropostasContent documentoProposals={[]} prazoProposals={prazos} />);

      const headers = screen.getAllByRole("button", { name: /propostas?\s·/i });
      expect(headers.map((h) => h.textContent)).toEqual([
        expect.stringMatching(/Balancete_2025\.xlsx.*1 proposta\b/),
        expect.stringMatching(/Acordo_de_Socios\.pdf.*2 propostas/),
      ]);
      expect(screen.getByText("Balancete mensal")).toBeInTheDocument();
      expect(screen.queryByText("Assembleia anual")).not.toBeInTheDocument();
    });

    it("opens a closed group, its newest proposal first", async () => {
      const user = userEvent.setup();
      render(<PropostasContent documentoProposals={[]} prazoProposals={prazos} />);

      await user.click(screen.getByRole("button", { name: /Acordo_de_Socios\.pdf/ }));

      const mid = screen.getByText("Prestação de contas");
      const old = screen.getByText("Assembleia anual");
      expect(mid.compareDocumentPosition(old) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("keeps the pending count of the tab whatever is open", () => {
      render(<PropostasContent documentoProposals={[]} prazoProposals={prazos} />);

      expect(screen.getByRole("tab", { name: /prazos\s*3/i })).toBeInTheDocument();
    });

    it("folds a long reasoning to its first lines, with ver mais, and shows when it was proposed", async () => {
      const user = userEvent.setup();
      const long = { ...prazos[1], raciocinio: `${"O balancete traz os saldos de cada conta. ".repeat(8)}Fim.` };
      render(<PropostasContent documentoProposals={[]} prazoProposals={[long]} />);

      expect(screen.getByText(/proposta em \d{2}\/12\/2026 \d{2}:\d{2}/)).toBeInTheDocument();
      const text = screen.getByText(/O balancete traz os saldos/);
      expect(text.closest("p")).toHaveClass("line-clamp-2");

      await user.click(screen.getByRole("button", { name: "ver mais" }));

      expect(text.closest("p")).not.toHaveClass("line-clamp-2");
      expect(screen.getByRole("button", { name: "ver menos" })).toBeInTheDocument();
    });

    it("does not fold a short reasoning", () => {
      render(<PropostasContent documentoProposals={[]} prazoProposals={[prazos[1]]} />);

      expect(screen.queryByRole("button", { name: "ver mais" })).not.toBeInTheDocument();
    });
  });
});
