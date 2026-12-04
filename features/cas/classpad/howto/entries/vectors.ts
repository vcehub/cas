// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const VECTORS: HowTo[] = [
  {
    id: "dot-product",
    title: "Dot product",
    when: "a · b, or test if two vectors are perpendicular",
    group: "vectors",
    subjects: ["specialist"],
    words: ["dot product", "scalar product", "dotp", "perpendicular", "orthogonal"],
    ways: [
      {
        label: "With the vector template",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Vector", "dotP"] },
          { kind: "key", tab: "Math2", key: "[■/□]", say: "A column with two boxes." },
          { kind: "type", text: "1" },
          { kind: "body", key: "Down" },
          { kind: "type", text: "2" },
          { kind: "body", key: "Right", say: "Right steps out of the column." },
          { kind: "type", text: "," },
          { kind: "key", tab: "Math2", key: "[■/□]", say: "The second vector gets its own template." },
          { kind: "type", text: "3" },
          { kind: "body", key: "Down" },
          { kind: "type", text: "4" },
          { kind: "body", key: "Right" },
          { kind: "type", text: ")" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Typed in full, for three entries",
        steps: [{ kind: "type", text: "dotP([[1],[2],[3]],[[4],[5],[6]])", say: "Each vector is one column: a pair of square brackets round a bracket for each entry." }, { kind: "body", key: "EXE" }],
      },
    ],
    syntax: "dotP(a, b)",
    example: [
      { input: "dotP([[1],[2]],[[3],[4]])", output: "11" },
      { input: "dotP([[1],[2],[3]],[[4],[5],[6]])", output: "32" },
    ],
    watch: "Two vectors are perpendicular when their dot product is 0.",
  },
  {
    id: "cross-product",
    title: "Cross product",
    when: "A vector perpendicular to two others, or a plane's normal",
    group: "vectors",
    subjects: ["specialist"],
    words: ["cross product", "vector product", "crossp", "normal vector", "plane"],
    ways: [
      {
        label: "From the Action menu",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Vector", "crossP"] },
          { kind: "type", text: "[[1],[2],[3]],[[4],[5],[6]])", say: "Each vector is a column in square brackets." },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Typed in full",
        steps: [{ kind: "type", text: "crossP([[1],[2],[3]],[[4],[5],[6]])" }, { kind: "body", key: "EXE" }],
      },
    ],
    syntax: "crossP(a, b)",
    example: [{ input: "crossP([[1],[2],[3]],[[4],[5],[6]])", output: "[[-3][6][-3]]" }],
    watch: "Swap the two vectors and the answer flips sign.",
  },
  {
    id: "magnitude",
    title: "Magnitude and unit vector",
    when: "|a|, or a unit vector in the direction of a",
    group: "vectors",
    subjects: ["specialist"],
    words: ["magnitude", "length", "norm", "modulus of a vector", "unit vector", "a hat", "unitv"],
    ways: [
      {
        label: "Magnitude",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "menu", app: "main", title: "Action", path: ["Vector", "norm"] },
          { kind: "key", tab: "Math2", key: "[■/□]" },
          { kind: "type", text: "3" },
          { kind: "body", key: "Down" },
          { kind: "type", text: "4" },
          { kind: "body", key: "Right" },
          { kind: "type", text: ")" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Unit vector",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "menu", app: "main", title: "Action", path: ["Vector", "unitV"] },
          { kind: "key", tab: "Math2", key: "[■/□]" },
          { kind: "type", text: "3" },
          { kind: "body", key: "Down" },
          { kind: "type", text: "4" },
          { kind: "body", key: "Right" },
          { kind: "type", text: ")" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "norm(a), unitV(a)",
    example: [
      { input: "norm([[3],[4]])", output: "5" },
      { input: "unitV([[3],[4]])", output: "[[3/5][4/5]]" },
    ],
    watch: "Pick norm from the Vector submenu. The one under Matrix is a different norm.",
  },
  {
    id: "angle-between-vectors",
    title: "Angle between two vectors",
    when: "Find the angle between a and b",
    group: "vectors",
    subjects: ["specialist"],
    words: ["angle between", "angle", "vectors", "cos theta"],
    ways: [
      {
        label: "The angle command",
        steps: [
          { kind: "type", text: "angle([[1],[0]],[[1],[1]])" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "From the dot product",
        steps: [{ kind: "type", text: "cos⁻¹(dotP([[1],[0]],[[1],[1]])/(norm([[1],[0]])*norm([[1],[1]])))" }, { kind: "body", key: "EXE" }],
      },
    ],
    syntax: "angle(a, b)",
    example: [
      { input: "angle([[1],[0]],[[1],[1]])", output: "π/4" },
      { input: "cos⁻¹(dotP([[1],[0]],[[1],[1]])/(norm([[1],[0]])*norm([[1],[1]])))", output: "π/4" },
    ],
    watch: "The answer is in radians or degrees to match the status bar.",
  },
  {
    id: "vector-resolute",
    title: "Vector resolute",
    when: "The component of a in the direction of b",
    group: "vectors",
    subjects: ["specialist"],
    words: ["vector resolute", "projection", "component", "parallel to", "perpendicular component"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Vector", "dotP"] },
          { kind: "type", text: "[[1],[2],[2]],[[2],[0],[1]])/(norm([[2],[0],[1]]))^2*[[2],[0],[1]]" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "dotP(a, b) / norm(b)² · b",
    example: [{ input: "dotP([[1],[2],[2]],[[2],[0],[1]])/(norm([[2],[0],[1]]))^2*[[2],[0],[1]]", output: "[[8/5][0][4/5]]" }],
    watch: "Divide by the square of the length of b, then multiply by b itself.",
  },
  {
    id: "plane-equation",
    title: "Equation of a plane",
    when: "The plane through three points, or with two direction vectors",
    group: "vectors",
    subjects: ["specialist"],
    owns: ["plane"],
    words: ["cartesian equation of a plane", "normal vector", "three points", "ax by cz"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Vector", "crossP"] },
          { kind: "type", text: "[[1],[0],[1]],[[0],[1],[2]])" },
          { kind: "body", key: "EXE", say: "That is the normal. Dot it with a point on the plane for the right-hand side." },
        ],
      },
    ],
    syntax: "n = crossP(u, v), then n · r = n · a",
    example: [
      { input: "crossP([[1],[0],[1]],[[0],[1],[2]])", output: "[[-1][-2][1]]" },
      { input: "dotP([[-1],[-2],[1]],[[1],[1],[1]])", output: "-2" },
    ],
    watch: "So the plane is −x − 2y + z = −2.",
  },
  {
    id: "lines-intersect",
    title: "Where two lines meet",
    when: "Do two lines in 3D intersect, and where",
    group: "vectors",
    subjects: ["specialist"],
    words: ["intersect", "lines in 3d", "vector equation of a line", "parameter", "skew"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "solve(" },
          { kind: "type", text: "[[1],[2],[3]]+t*[[1],[0],[1]]=[[2],[2],[4]]+s*[[0],[1],[1]],{t,s})" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "solve(a + t·d = b + s·e, {t, s})",
    example: [{ input: "solve([[1],[2],[3]]+t*[[1],[0],[1]]=[[2],[2],[4]]+s*[[0],[1],[1]],{t,s})", output: "{t=1,s=0}" }],
    watch: "No Solution means the lines are parallel or skew.",
  },
];
