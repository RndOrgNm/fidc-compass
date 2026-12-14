import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";

interface XlsxViewerTableProps {
  fileData: ArrayBuffer | null;
  /** The sheet to show, counted from 1; `sheetName` wins when given and found. */
  currentSheet: number;
  /** The sheet to show by name, as a citation names it (`Balancete`). */
  sheetName?: string;
  /** A row to mark and scroll to, numbered as in Excel (the sheet's first row is 1). */
  highlightRow?: number;
  /** Excel's row numbers and column letters along the edges, so a cited row and cell can be found by eye. */
  headings?: boolean;
  onSheetNames?: (names: string[]) => void;
  /** Called when the file cannot be opened (damaged, protected by a password), so the caller can fall back. */
  onError?: (message: string) => void;
  className?: string;
}

export function XlsxViewerTable({
  fileData,
  currentSheet,
  sheetName: wantedSheet,
  highlightRow,
  headings = false,
  onSheetNames,
  onError,
  className = "",
}: XlsxViewerTableProps) {
  const highlighted = useRef<HTMLTableRowElement | null>(null);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!fileData) {
      setWorkbook(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const wb = XLSX.read(fileData, { type: "array" });
      setWorkbook(wb);
      onSheetNames?.(wb.SheetNames);
    } catch (err) {
      const message = (err as Error)?.message || "Erro ao carregar planilha";
      setError(message);
      onError?.(message);
    } finally {
      setLoading(false);
    }
  }, [fileData, onSheetNames, onError]);

  const { grid, merges, origin } = useMemo(() => {
    const empty = { grid: [] as string[][], merges: [], origin: { r: 0, c: 0 } };
    if (!workbook) return empty;
    const sheetName =
      wantedSheet && workbook.SheetNames.includes(wantedSheet) ? wantedSheet : workbook.SheetNames[currentSheet - 1];
    const sheet = sheetName ? workbook.Sheets[sheetName] : null;
    if (!sheet || !sheet["!ref"]) return empty;

    // Build a full rectangular grid (not sheet_to_json's ragged rows) so cell
    // coordinates line up 1:1 with `!merges`, which are absolute row/col indexes.
    const range = XLSX.utils.decode_range(sheet["!ref"]);
    const g: string[][] = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
      const row: string[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cell = sheet[XLSX.utils.encode_cell({ r, c })];
        row.push(cell ? XLSX.utils.format_cell(cell) : "");
      }
      g.push(row);
    }
    const m = (sheet["!merges"] || []).map((merge) => ({
      s: { r: merge.s.r - range.s.r, c: merge.s.c - range.s.c },
      e: { r: merge.e.r - range.s.r, c: merge.e.c - range.s.c },
    }));
    // Where the grid starts on the sheet: its first row and column are not always A1.
    return { grid: g, merges: m, origin: range.s };
  }, [workbook, currentSheet, wantedSheet]);

  // The marked row is brought into view once it is drawn, as a PDF opens at the cited page.
  useEffect(() => {
    highlighted.current?.scrollIntoView?.({ block: "center" });
  }, [grid, highlightRow]);

  // Merged cells: sheet_to_json-style flattening only keeps the value in the
  // top-left cell, so a merged block reads as mostly blank. Track spans so
  // the top-left cell renders with rowSpan/colSpan (like Excel) and the rest
  // of the block is skipped, instead of showing empty cells around it.
  const spans = useMemo(() => {
    const map = new Map<string, { rowSpan: number; colSpan: number } | "skip">();
    for (const merge of merges) {
      const rowSpan = merge.e.r - merge.s.r + 1;
      const colSpan = merge.e.c - merge.s.c + 1;
      if (rowSpan > 1 || colSpan > 1) {
        map.set(`${merge.s.r},${merge.s.c}`, { rowSpan, colSpan });
      }
      for (let r = merge.s.r; r <= merge.e.r; r++) {
        for (let c = merge.s.c; c <= merge.e.c; c++) {
          if (r === merge.s.r && c === merge.s.c) continue;
          map.set(`${r},${c}`, "skip");
        }
      }
    }
    return map;
  }, [merges]);

  if (error) {
    return (
      <div className={`flex items-center justify-center text-destructive p-4 ${className}`}>
        <span className="text-sm">{error}</span>
      </div>
    );
  }

  if (loading || !fileData) {
    return (
      <div className={`flex items-center justify-center text-muted-foreground p-4 ${className}`}>
        <span className="text-sm">Carregando...</span>
      </div>
    );
  }

  if (!grid.length) {
    return (
      <div className={`flex items-center justify-center text-muted-foreground p-4 ${className}`}>
        <span className="text-sm">Planilha vazia.</span>
      </div>
    );
  }

  return (
    <div className={`overflow-auto bg-white text-slate-900 ${className}`}>
      <table className="min-w-full border-collapse text-sm">
        {headings && (
          <thead>
            <tr className="bg-slate-200 text-[11px] text-slate-600">
              <th scope="col" className="border border-slate-300 px-2" />
              {(grid[0] ?? []).map((_, j) => (
                <th key={j} scope="col" className="border border-slate-300 px-2 py-0.5 font-medium">
                  {XLSX.utils.encode_col(origin.c + j)}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {grid.map((row, i) => {
            const excelRow = origin.r + i + 1;
            const marked = highlightRow === excelRow;
            return (
              <tr
                key={i}
                ref={marked ? highlighted : undefined}
                data-row={excelRow}
                aria-current={marked ? "true" : undefined}
                className={
                  marked
                    ? "bg-amber-100 font-medium outline outline-2 outline-amber-400"
                    : i === 0
                      ? "bg-slate-100 font-medium"
                      : "even:bg-slate-50"
                }
              >
                {headings && (
                  <th
                    scope="row"
                    className="border border-slate-300 bg-slate-200 px-2 text-right text-[11px] font-medium text-slate-600"
                  >
                    {excelRow}
                  </th>
                )}
                {row.map((cell, j) => {
                  const span = spans.get(`${i},${j}`);
                  if (span === "skip") return null;
                  return (
                    <td
                      key={j}
                      rowSpan={span?.rowSpan}
                      colSpan={span?.colSpan}
                      className="border border-slate-200 px-3 py-1.5 whitespace-nowrap"
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
