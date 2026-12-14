import { describe, expect, it } from "vitest";

import { formatPropostoEm, groupByFile } from "./propostaGroups";

interface Item {
  id: string;
  nome: string;
  url?: string | null;
  em?: string;
}

const group = (items: Item[]) =>
  groupByFile(
    items,
    (i) => ({ nome: i.nome, onedriveUrl: i.url }),
    (i) => i.em,
  ).map((g) => ({ arquivo: g.arquivo, latest: g.latest, ids: g.items.map((i) => i.id) }));

describe("groupByFile", () => {
  it("puts the newest proposal first, and the group of the newest file first", () => {
    expect(
      group([
        { id: "a1", nome: "acordo.pdf", em: "2026-12-01T10:00:00Z" },
        { id: "b1", nome: "balancete.xlsx", em: "2026-12-14T15:00:00Z" },
        { id: "a2", nome: "acordo.pdf", em: "2026-12-10T09:00:00Z" },
      ]),
    ).toEqual([
      { arquivo: "balancete.xlsx", latest: "2026-12-14T15:00:00Z", ids: ["b1"] },
      { arquivo: "acordo.pdf", latest: "2026-12-10T09:00:00Z", ids: ["a2", "a1"] },
    ]);
  });

  it("tells two files of the same name apart by their OneDrive link", () => {
    const groups = group([
      { id: "x", nome: "relatorio.pdf", url: "https://onedrive/a/relatorio.pdf", em: "2026-12-02T00:00:00Z" },
      { id: "y", nome: "relatorio.pdf", url: "https://onedrive/b/relatorio.pdf", em: "2026-12-01T00:00:00Z" },
    ]);
    expect(groups.map((g) => g.ids)).toEqual([["x"], ["y"]]);
  });

  it("puts a proposal with no date or a bad one after the dated ones, keeping the order they came in", () => {
    const groups = group([
      { id: "sem-data", nome: "c.pdf" },
      { id: "ruim", nome: "d.pdf", em: "ontem" },
      { id: "com-data", nome: "e.pdf", em: "2026-01-01T00:00:00Z" },
    ]);
    expect(groups.map((g) => g.ids[0])).toEqual(["com-data", "sem-data", "ruim"]);
  });

  it("is empty for no proposals", () => {
    expect(group([])).toEqual([]);
  });
});

describe("formatPropostoEm", () => {
  it("shows day, month, year and time, and nothing for a missing or bad date", () => {
    expect(formatPropostoEm(new Date(2026, 11, 14, 15, 28).toISOString())).toBe("14/12/2026 15:28");
    expect(formatPropostoEm(undefined)).toBeUndefined();
    expect(formatPropostoEm("ontem")).toBeUndefined();
  });
});
