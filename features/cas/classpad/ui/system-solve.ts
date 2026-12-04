import type { Row } from "../../math/tree";
import { rowToLinear } from "../../math/tree";

/**
 * A line that is nothing but the brace template (a stack of equations) is a system to solve: the device has a box
 * for the unknowns, ours does not, so they are the single-letter variables the equations use, x, y, z first.
 * Returns the line to run, or null when the row is anything else.
 */
export function systemSolveText(row: Row): string | null {
  if (row.length !== 1 || row[0]!.t !== "system") return null;
  const eqs = row[0]!.rows.map((r) => rowToLinear(r).trim()).filter(Boolean);
  if (!eqs.length) return null;
  const seen = new Set<string>();
  for (const eq of eqs) for (const m of eq.matchAll(/[A-Za-z]+/g)) if (m[0].length === 1 && m[0] !== "e" && m[0] !== "i") seen.add(m[0]);
  const rank = (v: string) => ("xyz".includes(v) ? "xyz".indexOf(v) : 3);
  const vars = [...seen].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  return vars.length ? `solve({${eqs.join(",")}},{${vars.join(",")}})` : null;
}
