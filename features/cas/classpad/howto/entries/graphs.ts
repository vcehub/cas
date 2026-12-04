// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const GRAPHS: HowTo[] = [
  {
    id: "graph-a-function",
    title: "Graph a function",
    when: "You need to see a graph, or sketch one",
    group: "graphs",
    subjects: ["methods", "specialist", "general"],
    words: ["graph", "plot", "sketch", "draw", "graph and table", "add graphs", "see the curve", "curve", "draw the curve", "graph y ="],
    ways: [
      {
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^3-12x", say: "Type it on the y1 line." },
          { kind: "body", key: "EXE", say: "The box in front of y1 gets ticked." },
          { kind: "toolbar", app: "graph", pane: "editor", button: "graph", say: "This draws the graph in the window." },
        ],
      },
    ],
    example: [{ input: "x^3-12x", output: "" }],
    watch: "A domain goes after a | on the same line: x^2|x≥0.",
  },
  {
    id: "window-settings",
    title: "Set the window",
    when: "A turning point or intercept is off the screen",
    group: "graphs",
    subjects: ["methods", "specialist", "general"],
    words: ["window", "zoom", "axes", "off screen", "can't see", "xmin", "xmax", "ymin", "ymax", "scale", "view window"],
    ways: [
      {
        label: "The View Window button",
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "vw" },
          { kind: "dialog", app: "graph", title: "View Window", fields: [{ label: "xmin", value: "-6" }, { label: "max", value: "6", nth: 0 }, { label: "ymin", value: "-20" }, { label: "max", value: "20", nth: 1 }], button: "OK", say: "The first max is for x and the second is for y." },
        ],
      },
      {
        label: "From the settings",
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "menu", app: "graph", pane: "editor", title: "gear", path: ["View Window"] },
          { kind: "dialog", app: "graph", title: "View Window", fields: [{ label: "xmin", value: "-6" }, { label: "max", value: "6", nth: 0 }, { label: "ymin", value: "-20" }, { label: "max", value: "20", nth: 1 }], button: "OK" },
        ],
      },
      {
        label: "Let it choose",
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^3-12x" },
          { kind: "body", key: "EXE" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "graph" },
          { kind: "menu", app: "graph", pane: "graph", title: "Zoom", path: ["Auto"], say: "This fits the window to the graph." },
        ],
      },
    ],
    example: [{ input: "x^3-12x", output: "" }],
    watch: "Zoom > Initialize puts the window back where it started.",
  },
  {
    id: "graph-intersection",
    title: "Where two graphs meet, on the graph",
    when: "Read off a point of intersection",
    group: "graphs",
    subjects: ["methods", "specialist", "general"],
    words: ["intersection", "intersect", "meet", "cross", "point of intersection", "where they cross", "points of intersection"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^2" },
          { kind: "body", key: "EXE" },
          { kind: "type", text: "x+2", say: "Type it on the y2 line." },
          { kind: "body", key: "EXE" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "graph" },
          { kind: "menu", app: "graph", pane: "graph", title: "Analysis", path: ["G-Solve", "Intersection"], say: "The right arrow key moves to the next intersection." },
        ],
      },
    ],
    example: [{ input: "x^2", output: "" }, { input: "x+2", output: "" }],
    watch: "Decimals only. For exact values, solve f(x) = g(x).",
  },
  {
    id: "graph-maximum",
    title: "Turning points, on the graph",
    when: "Read off a maximum or minimum",
    group: "graphs",
    subjects: ["methods", "specialist", "general"],
    words: ["turning point", "maximum", "minimum", "max on graph", "min on graph", "peak", "stationary"],
    ways: [
      {
        label: "Maximum",
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^3-12x" },
          { kind: "body", key: "EXE" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "graph" },
          { kind: "menu", app: "graph", pane: "graph", title: "Analysis", path: ["G-Solve", "Max"] },
        ],
      },
      {
        label: "Minimum",
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^3-12x" },
          { kind: "body", key: "EXE" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "graph" },
          { kind: "menu", app: "graph", pane: "graph", title: "Analysis", path: ["G-Solve", "Min"] },
        ],
      },
    ],
    example: [{ input: "x^3-12x", output: "" }],
    watch: "Decimals only. For exact values, solve the derivative = 0.",
  },
  {
    id: "graph-table",
    title: "Table of values",
    when: "List y values for a range of x",
    group: "graphs",
    subjects: ["methods", "specialist", "general"],
    words: ["table", "table of values", "values", "list values"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^2" },
          { kind: "body", key: "EXE" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "table", say: "The table opens below the editor." },
        ],
      },
      {
        label: "Choose the x values first",
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "toolbar", app: "graph", pane: "editor", button: "tinput" },
          { kind: "dialog", app: "graph", title: "Table Input", fields: [{ label: "Start", value: "-3" }, { label: "End", value: "3" }, { label: "Step", value: "1" }], button: "OK" },
        ],
      },
    ],
    example: [{ input: "x^2", output: "" }],
    watch: "A value the function isn't defined at shows Error in its row.",
  },
  {
    id: "slider",
    title: "A slider for a parameter",
    when: "See how a graph changes as k changes",
    group: "graphs",
    subjects: ["methods", "specialist"],
    words: ["slider", "parameter", "vary", "family of curves", "transformation", "animate", "dynamic graph"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "a*x^2" },
          { kind: "body", key: "EXE" },
          { kind: "menu", app: "graph", pane: "editor", title: "diamond", path: ["Dynamic Graph"], say: "A slider appears for a. Tap its arrows to change it." },
        ],
      },
    ],
    example: [{ input: "a*x^2", output: "" }],
    watch: "Up to three letters get a slider. Use a*x, not ax.",
  },
  {
    id: "graph-zero",
    title: "Graph a function and read off its x-intercepts",
    when: "Sketch y = f(x), then find where it crosses the x-axis",
    group: "graphs",
    subjects: ["methods", "specialist", "general"],
    owns: ["graph"],
    words: ["graph", "plot", "sketch", "draw", "zero", "x intercept", "root", "crosses the x axis", "g-solve", "graph and table", "where y is zero"],
    ways: [
      {
        steps: [
          { kind: "launch", app: "graph" },
          { kind: "type", text: "x^2-4", say: "Type it on the y1 line." },
          { kind: "body", key: "EXE", say: "The box in front of y1 gets ticked." },
          { kind: "toolbar", app: "graph", pane: "editor", button: "graph", say: "This draws the graph in the window." },
          { kind: "menu", app: "graph", pane: "graph", title: "Analysis", path: ["G-Solve", "Root"] },
        ],
      },
    ],
    example: [{ input: "x^2-4", output: "" }],
    watch: "Root shows one x-intercept. Press the right arrow key for the next.",
  },
];
