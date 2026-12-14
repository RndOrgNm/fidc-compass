import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";

import { XlsxViewerTable } from "./XlsxViewerTable";

// Two sheets, made up: "Resumo" first, so a viewer that ignores the sheet name shows the wrong one.
function workbook(): ArrayBuffer {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Resumo"], ["Total", 2000]]), "Resumo");
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.aoa_to_sheet([
      ["Conta", "Descrição", "Saldo"],
      [1, "ATIVO", 1250.75],
      [42, "Imóvel de exemplo", 1000.5],
    ]),
    "Balancete",
  );
  return XLSX.write(book, { type: "array", bookType: "xlsx" });
}

describe("XlsxViewerTable", () => {
  it("shows the sheet by its index, as the documents tab uses it", () => {
    render(<XlsxViewerTable fileData={workbook()} currentSheet={1} />);

    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.queryByText("Imóvel de exemplo")).not.toBeInTheDocument();
    // No headings unless asked: the documents tab looks as before.
    expect(screen.queryByRole("columnheader", { name: "A" })).not.toBeInTheDocument();
  });

  it("shows the sheet a citation names, whatever its index", () => {
    render(<XlsxViewerTable fileData={workbook()} currentSheet={1} sheetName="Balancete" />);

    expect(screen.getByText("Imóvel de exemplo")).toBeInTheDocument();
    expect(screen.queryByText("Total")).not.toBeInTheDocument();
  });

  it("falls back to the index when the named sheet is not there", () => {
    render(<XlsxViewerTable fileData={workbook()} currentSheet={1} sheetName="Inexistente" />);

    expect(screen.getByText("Total")).toBeInTheDocument();
  });

  it("marks the cited row, numbered as in Excel, and nothing else", () => {
    const { container } = render(
      <XlsxViewerTable fileData={workbook()} currentSheet={1} sheetName="Balancete" highlightRow={3} />,
    );

    const marked = container.querySelectorAll('tr[aria-current="true"]');
    expect(marked).toHaveLength(1);
    expect(marked[0]).toHaveAttribute("data-row", "3");
    expect(marked[0]).toHaveTextContent("Imóvel de exemplo");
  });

  it("draws Excel's row numbers and column letters along the edges when asked", () => {
    render(<XlsxViewerTable fileData={workbook()} currentSheet={1} sheetName="Balancete" headings />);

    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["", "A", "B", "C"]);
    expect(screen.getAllByRole("rowheader").map((h) => h.textContent)).toEqual(["1", "2", "3"]);
  });
});
