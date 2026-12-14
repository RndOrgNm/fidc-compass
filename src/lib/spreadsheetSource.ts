/** A spreadsheet the source viewer opens: .xlsx, .xlsm or the older .xls. */
export function isSpreadsheet(nome: string | null | undefined): boolean {
  return /\.(xlsx|xlsm|xls)$/i.test(nome ?? "");
}

/** A file the source viewer can draw: a PDF, or a spreadsheet. Anything else shows the cited text alone. */
export function isViewableFile(nome: string | null | undefined): boolean {
  return /\.pdf$/i.test(nome ?? "") || isSpreadsheet(nome);
}

/**
 * The sheet and the row (numbered as in Excel) a spreadsheet source points to, from its id, `<sheet>!<row>`
 * (`Balancete!14`). A sheet name may itself have a `!`, so the row is what follows the last one. Null for
 * an id that is no row of a spreadsheet, such as a chunk's `c12`.
 */
export function spreadsheetRowOf(id: string | null | undefined): { sheet: string; row: number } | null {
  const match = /^(.+)!(\d+)$/.exec(id ?? "");
  return match ? { sheet: match[1], row: Number(match[2]) } : null;
}
