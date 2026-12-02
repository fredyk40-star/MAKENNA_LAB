import { isDailyLearningWorld, type DailyLearningWorld } from "@/lib/daily-learning";
import { parseCsvRows } from "@/lib/developer/quiz-csv";

export const DAILY_LEARNING_CSV_COLUMNS = [
  "code",
  "world",
  "title",
  "description",
  "href",
  "min_age",
  "max_age",
] as const;

export const DAILY_LEARNING_CSV_TEMPLATE = [
  DAILY_LEARNING_CSV_COLUMNS.join(","),
  "abc-letter-sound-001,abc_world,Find a letter sound,Choose a letter and say its sound.,/child/abc-learning/phonics,5,8",
  "number-count-001,number_world,Count everyday objects,Count five objects around you.,/child/123-numbers/count,5,8",
].join("\n");

export type DailyLearningCatalogRow = {
  code: string;
  world: DailyLearningWorld;
  title: string;
  description: string;
  href: string;
  minAge: number;
  maxAge: number;
};

export type DailyLearningCatalogResult = {
  rows: DailyLearningCatalogRow[];
  errors: Array<{ row: number; message: string }>;
};

export function parseDailyLearningCatalogCsv(text: string): DailyLearningCatalogResult {
  const parsedRows = parseCsvRows(text);
  const [header, ...data] = parsedRows;
  const errors: DailyLearningCatalogResult["errors"] = [];
  if (!header) return { rows: [], errors: [{ row: 1, message: "CSV header is required." }] };

  const columns = header.map((column) => column.trim().toLowerCase());
  if (columns.length !== DAILY_LEARNING_CSV_COLUMNS.length
      || DAILY_LEARNING_CSV_COLUMNS.some((column, index) => columns[index] !== column)) {
    return {
      rows: [],
      errors: [{
        row: 1,
        message: `Use exactly this header: ${DAILY_LEARNING_CSV_COLUMNS.join(",")}`,
      }],
    };
  }

  const rows: DailyLearningCatalogRow[] = [];
  const codes = new Set<string>();
  data.forEach((cells, index) => {
    const rowNumber = index + 2;
    if (cells.every((cell) => !cell.trim())) return;
    const [code, world, title, description, href, minAgeText, maxAgeText] = cells.map((cell) => cell.trim());
    const minAge = Number(minAgeText);
    const maxAge = Number(maxAgeText);
    const invalid =
      cells.length !== DAILY_LEARNING_CSV_COLUMNS.length
      || !code || !/^[a-z0-9][a-z0-9-]{1,79}$/.test(code)
      || codes.has(code)
      || !isDailyLearningWorld(world ?? "")
      || !title || title.length > 150
      || !description || description.length > 2_000
      || !href || href.length > 500 || !href.startsWith("/child/") || href.startsWith("//")
      || !Number.isInteger(minAge) || minAge < 3 || minAge > 18
      || !Number.isInteger(maxAge) || maxAge < minAge || maxAge > 18;

    if (invalid) {
      errors.push({ row: rowNumber, message: "Check code uniqueness, world, title, description, child route and age range." });
      return;
    }

    codes.add(code!);
    rows.push({
      code: code!,
      world: world as DailyLearningWorld,
      title: title!,
      description: description!,
      href: href!,
      minAge,
      maxAge,
    });
  });

  return { rows, errors };
}
