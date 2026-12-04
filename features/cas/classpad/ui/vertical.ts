import { getSlot, rowAt, type Step } from "../../math/cursor";
import { moveVertical, type EditState } from "../../math/editor";

/**
 * Up and down in the input line. Fractions are handled by the shared editor; a matrix, the brace template and a
 * piecewise template also step between their rows here, keeping the column where there is one.
 */
export function moveVerticalClassPad(s: EditState, dir: "up" | "down"): EditState | null {
  const viaFrac = moveVertical(s, dir);
  if (viaFrac) return viaFrac;
  const path = s.cursor.path;
  const delta = dir === "down" ? 1 : -1;
  for (let d = path.length - 1; d >= 0; d--) {
    const step = path[d]!;
    const node = rowAt(s.row, path.slice(0, d))[step.node];
    if (!node) continue;
    const p = step.slot.split(".");
    let target: string | null = null;
    if (node.t === "matrix" && p[0] === "c") {
      const r = Number(p[1]) + delta;
      if (r >= 0 && r < node.cells.length) target = `c.${r}.${p[2]}`;
    } else if (node.t === "system" && p[0] === "s") {
      const r = Number(p[1]) + delta;
      if (r >= 0 && r < node.rows.length) target = `s.${r}`;
    } else if (node.t === "piecewise" && p[0] === "p") {
      const r = Number(p[1]) + delta;
      if (r >= 0 && r < node.rows.length) target = `p.${r}.${p[2]}`;
    } else continue;
    if (!target) return null;
    const inner = getSlot(node, target);
    const here = path.slice(0, d) as Step[];
    return { row: s.row, cursor: { path: [...here, { node: step.node, slot: target }], index: Math.min(s.cursor.index, inner.length) } };
  }
  return null;
}
