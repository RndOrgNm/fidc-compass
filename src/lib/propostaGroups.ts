import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

/** The proposals one source file gave rise to, newest first, and when the newest was proposed. */
export interface ProposalGroup<T> {
  key: string;
  arquivo: string;
  latest?: string;
  items: T[];
}

/**
 * The proposals grouped by the file they came from, newest first inside a group, and the groups
 * ordered by their newest proposal. A proposal with no date goes after the dated ones, in the order
 * it came. Two files are told apart by their OneDrive link when they have one, else by name.
 */
export function groupByFile<T>(
  items: T[],
  fileOf: (item: T) => { nome: string; onedriveUrl?: string | null },
  dateOf: (item: T) => string | undefined,
): ProposalGroup<T>[] {
  const time = (item: T) => {
    const parsed = Date.parse(dateOf(item) ?? "");
    return Number.isNaN(parsed) ? -Infinity : parsed;
  };
  const sorted = items.map((item, i) => ({ item, i })).sort((a, b) => time(b.item) - time(a.item) || a.i - b.i);
  const groups = new Map<string, ProposalGroup<T>>();
  for (const { item } of sorted) {
    const file = fileOf(item);
    const key = file.onedriveUrl || file.nome;
    const group = groups.get(key) ?? { key, arquivo: file.nome, latest: dateOf(item), items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** "14/12/2026 15:28", or nothing for a date that is missing or not a date. */
export function formatPropostoEm(iso?: string): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? undefined : format(date, "dd/MM/yyyy HH:mm", { locale: ptBR });
}
