import { listCells, type StatDoc } from "../state/stat-doc";

/** CSV for the list editor: reading and writing text, with the separator and decimal symbol the CSV Format dialog sets. No React, no files. */

export type CsvFormat = { sep: "Comma" | "Semicolon"; dec: "Period" | "Comma" };
export const CSV_DEFAULT: CsvFormat = { sep: "Comma", dec: "Period" };
export const CSV_KEY = "vcehub.cas.classpad.stat.csv.v1";

/** Largest import: columns are the lists on offer, rows the longest list the editor takes. */
export const CSV_MAX_COLS = 26;
export const CSV_MAX_ROWS = 999;

export class CsvError extends Error {
  constructor(public title: string, message: string) {
    super(message);
  }
}

const sepChar = (f: CsvFormat) => (f.sep === "Comma" ? "," : ";");
const decChar = (f: CsvFormat) => (f.dec === "Period" ? "." : ",");

/** One line into cells; double quotes wrap a cell that holds the separator. */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** A cell as the list editor stores it: blank stays blank, a number is rewritten with a period, any text becomes 0. */
function cellOf(raw: string, dec: string): string {
  const t = raw.trim().replace(/−/g, "-");
  if (!t) return "";
  const n = dec === "." ? t : t.replace(dec, ".");
  return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(n) ? String(n.startsWith("+") ? n.slice(1) : n) : "0";
}

/** Columns of cells, one per file column. Ragged rows leave their missing cells blank. */
export function parseCsv(text: string, f: CsvFormat): string[][] {
  const rows = text.replace(/^[\uFEFF]/, "").split(/\r\n|\r|\n/);
  while (rows.length && !rows[rows.length - 1]!.trim()) rows.pop();
  if (!rows.length) throw new CsvError("Error", "The file holds no data.");
  const cells = rows.map((r) => splitLine(r, sepChar(f)).map((c) => cellOf(c, decChar(f))));
  const ncol = Math.max(...cells.map((r) => r.length));
  if (ncol > CSV_MAX_COLS || cells.length > CSV_MAX_ROWS) throw new CsvError("Error", "Invalid Data Size");
  return Array.from({ length: ncol }, (_, c) => cells.map((r) => r[c] ?? ""));
}

/** The editor's columns as CSV text: no list-name row and no Cal row; each list runs to its last filled cell. */
export function csvText(d: StatDoc, f: CsvFormat): string {
  const cols = d.names.map((n) => listCells(d, n));
  while (cols.length && !cols[cols.length - 1]!.length) cols.pop();
  const rows = Math.max(0, ...cols.map((c) => c.length));
  const dec = decChar(f);
  const out: string[] = [];
  for (let r = 0; r < rows; r++) {
    out.push(cols.map((c) => (c[r] ?? "").trim().replace(".", dec)).join(sepChar(f)));
  }
  return out.join("\r\n") + (out.length ? "\r\n" : "");
}

export function loadCsvFormat(): CsvFormat {
  try {
    const v = JSON.parse(localStorage.getItem(CSV_KEY) ?? "null") as Partial<CsvFormat> | null;
    return { sep: v?.sep === "Semicolon" ? "Semicolon" : "Comma", dec: v?.dec === "Comma" ? "Comma" : "Period" };
  } catch {
    return CSV_DEFAULT;
  }
}
export function saveCsvFormat(f: CsvFormat): void {
  try {
    localStorage.setItem(CSV_KEY, JSON.stringify(f));
  } catch {
    /* private window */
  }
}
