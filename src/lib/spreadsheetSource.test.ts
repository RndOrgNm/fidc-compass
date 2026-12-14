import { describe, expect, it } from "vitest";

import { isSpreadsheet, isViewableFile, spreadsheetRowOf } from "./spreadsheetSource";

describe("isSpreadsheet / isViewableFile", () => {
  it("knows a spreadsheet by its extension, in any case", () => {
    expect(["a.xlsx", "B.XLSX", "c.xlsm", "d.xls"].every(isSpreadsheet)).toBe(true);
    expect(["a.pdf", "a.docx", "xlsx", "", null, undefined].some(isSpreadsheet)).toBe(false);
  });

  it("can draw a PDF or a spreadsheet, nothing else", () => {
    expect(["a.pdf", "a.PDF", "a.xlsx", "a.xls"].every(isViewableFile)).toBe(true);
    expect(["a.docx", "a.csv", null].some(isViewableFile)).toBe(false);
  });
});

describe("spreadsheetRowOf", () => {
  it("reads the sheet and the Excel row of a source id", () => {
    expect(spreadsheetRowOf("Balancete!14")).toEqual({ sheet: "Balancete", row: 14 });
    expect(spreadsheetRowOf("Plano de contas!3")).toEqual({ sheet: "Plano de contas", row: 3 });
  });

  it("takes the row after the last '!', since a sheet name may have one", () => {
    expect(spreadsheetRowOf("Fluxo!2025!7")).toEqual({ sheet: "Fluxo!2025", row: 7 });
  });

  it("is null for an id that is no row: a chunk, a search result, nothing", () => {
    for (const id of ["c12", "sj6tdsf", "Balancete!", "!14", "", undefined, null]) {
      expect(spreadsheetRowOf(id)).toBeNull();
    }
  });
});
