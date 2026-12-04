// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import type { HowTo } from "../types";

export const BASICS: HowTo[] = [
  {
    id: "exact-or-decimal",
    title: "Exact answer or decimal",
    when: "The question says exact, or asks for decimal places",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["exact", "decimal", "approximate", "approx", "rounding", "surd", "fraction", "standard", "toggle", "0.5"],
    ways: [
      {
        label: "On one answer",
        steps: [
          { kind: "type", text: "325/31" },
          { kind: "body", key: "EXE" },
          { kind: "answer", say: "Tap the answer once and it highlights." },
          { kind: "toolbar", app: "main", button: "tb-decfrac", say: "It swaps that answer between fraction and decimal." },
        ],
      },
      {
        label: "For every answer",
        steps: [
          { kind: "type", text: "325/31" },
          { kind: "body", key: "EXE" },
          { kind: "status", field: "number", to: "Decimal", say: "Standard gives exact answers, Decimal gives decimals." },
          { kind: "body", key: "EXE", say: "An empty line runs ans again, now as a decimal." },
        ],
      },
    ],
    example: [
      { input: "325/31", output: "325/31" },
      { input: "325/31", output: "10.48387097", settings: { number: "Decimal" } },
    ],
    watch: "The status bar word stays on Decimal until you tap it back.",
  },
  {
    id: "degrees-or-radians",
    title: "Degrees or radians",
    when: "A trig answer looks wrong, or the question is in degrees",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["degrees", "radians", "angle mode", "deg", "rad", "trig mode", "settings", "angle"],
    ways: [
      {
        label: "From the status bar",
        steps: [{ kind: "status", field: "angle", to: "Deg", say: "Each tap goes Rad, Deg, Gra, then back to Rad." }],
      },
      {
        label: "From the settings",
        steps: [
          { kind: "menu", app: "main", title: "gear", path: ["Basic Format"] },
          { kind: "dialog", title: "Basic Format", fields: [{ label: "Angle", value: "Degree" }], button: "Set" },
        ],
      },
    ],
    example: [
      { input: "sin(30)", output: "1/2", settings: { angle: "Deg" } },
      { input: "sin(π/6)", output: "1/2" },
    ],
    watch: "Methods and Specialist use radians. Check the word before every trig question.",
  },
  {
    id: "define-function",
    title: "Define a function",
    when: "A question keeps using the same f(x)",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["define", "function", "f(x)", "name a function", "let f", "store a function"],
    owns: ["define"],
    ways: [
      {
        label: "With the keyboard",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math3", key: "Define" },
          { kind: "type", text: "f(x)=x^2-4x" },
          { kind: "body", key: "EXE", say: "The calculator answers done." },
        ],
      },
      {
        label: "From an expression already typed",
        steps: [
          { kind: "type", text: "x^2-4x" },
          { kind: "select" },
          { kind: "menu", app: "main", title: "Interactive", path: ["Define"] },
          { kind: "dialog", title: "Define", fields: [{ label: "Func name", value: "f" }, { label: "Variable/s", value: "x" }], button: "OK" },
        ],
      },
    ],
    syntax: "Define f(x)=expression",
    example: [
      { input: "Define f(x)=x^2-4x", output: "done" },
      { input: "f(5)", output: "5" },
    ],
    watch: "Once defined, f(x) works on every later line. A second function needs its own Define.",
  },
  {
    id: "store-value",
    title: "Store a value in a letter",
    when: "A later part reuses a constant you found",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["store", "assign", "save", "variable", "let a equal", "keep a value", "arrow"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "type", text: "11" },
          { kind: "key", tab: "Math1", key: "⇒", say: "The store arrow puts the value into the letter that comes next." },
          { kind: "type", text: "a" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "value ⇒ a",
    example: [
      { input: "11⇒a", output: "11" },
      { input: "a^2", output: "121" },
    ],
    watch: "Use a letter you won't solve for. Edit > Clear All Variables empties them all.",
  },
  {
    id: "soft-keyboard",
    title: "Open the keyboard and change tab",
    when: "You can't find a key: a template, solve(, Greek letters",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["keyboard", "soft keyboard", "keys", "tabs", "math1", "math2", "math3", "trig", "var", "abc", "template", "catalog"],
    owns: ["keyboard"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard", say: "The Keyboard key brings up the keyboard on the screen." },
          { kind: "tab", tab: "Math2", say: "Math2 holds the templates for d/dx, integrals, limits, sums and matrices." },
          { kind: "tab", tab: "Trig" },
          { kind: "tab", tab: "Var", say: "Var holds the letters a to z as variables." },
          { kind: "tab", tab: "abc", say: "The abc tab is a full keyboard for names and text." },
        ],
      },
    ],
    example: [],
    watch: "Math1 holds the fraction, power and root templates and the brace for simultaneous equations.",
  },
  {
    id: "decimal-places",
    title: "Change the decimal places shown",
    when: "Answers need more digits, or the question wants a set number of places",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["display digits", "fix", "decimal places", "rounding", "settings", "significant figures", "more digits", "round", "dp", "correct to", "number format", "basic format", "sci"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "gear", path: ["Basic Format"] },
          { kind: "dialog", title: "Basic Format", fields: [{ label: "Number Format", value: "Fix 4" }], button: "Set" },
        ],
      },
    ],
    example: [{ input: "1/3", output: "0.3333", settings: { number: "Decimal", numberFormat: { kind: "fix", digits: 4 } } }],
    watch: "Fix 4 keeps showing four places, in every later answer, until you change it back to Normal 1.",
  },
  {
    id: "clear-variables",
    title: "Clear stored values and functions",
    when: "Start of a new question, or an answer comes back strange",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["clear", "clear a-z", "reset", "delvar", "delete variable", "stored", "variables", "forget", "stuck", "x has a value", "wrong answer", "strange answer", "number instead of x", "clear all variables"],
    ways: [
      {
        label: "Every variable",
        steps: [
          { kind: "menu", app: "main", title: "Edit", path: ["Clear All Variables"] },
          { kind: "dialog", app: "main", title: "Clear All Variables", fields: [], button: "OK", say: "A box asks if you are sure. OK clears them." },
        ],
      },
      {
        label: "Single letters",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Command", "Clear_a_z"] },
          { kind: "body", key: "EXE", say: "The calculator answers done." },
        ],
      },
      {
        label: "One named variable",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Command", "DelVar"] },
          { kind: "type", text: "a" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "DelVar a",
    example: [{ input: "5⇒a", output: "5" }, { input: "Clear_a_z", output: "done" }],
    watch: "A stored x quietly changes later answers. Clear All Variables also removes your defined functions.",
  },
  {
    id: "such-that",
    title: "Substitute a value",
    when: "Evaluate an expression at x = 3, or apply a condition",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["substitute", "evaluate at", "plug in", "such that", "with", "given", "condition", "when x =", "f of", "for", "given that"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "type", text: "x^2+1" },
          { kind: "key", tab: "Math3", key: "|", say: "The with bar reads as \"given that\"." },
          { kind: "type", text: "x=3" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "expression | x = value",
    example: [{ input: "x^2+1|x=3", output: "10" }],
    watch: "It applies to that line only. The letter itself stays unchanged afterwards.",
  },
  {
    id: "reuse-answer",
    title: "Reuse the last answer",
    when: "A later part builds on an earlier answer",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["ans", "last answer", "previous answer", "history", "copy", "reuse"],
    ways: [
      {
        label: "The ans key",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "ans" },
          { kind: "type", text: "/2" },
          { kind: "body", key: "EXE" },
        ],
      },
      {
        label: "Start with an operator",
        steps: [{ kind: "type", text: "÷2", say: "A new line that starts with +, −, × or ÷ gets ans put in front of it." }, { kind: "body", key: "EXE" }],
      },
    ],
    example: [
      { input: "17*23", output: "391" },
      { input: "ans/2", output: "391/2" },
    ],
    watch: "ans is only the last answer. For an older one, define it or store it in a letter.",
  },
  {
    id: "new-problem",
    title: "Start a new problem",
    when: "A new question, with a clean screen",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["new problem", "fresh", "new question", "clear screen", "clear all", "clear history", "wipe", "empty the screen", "start again"],
    ways: [
      {
        steps: [
          { kind: "menu", app: "main", title: "Edit", path: ["Clear All"] },
          { kind: "dialog", app: "main", title: "Clear All", fields: [], button: "OK", say: "A box asks if you are sure. OK clears the screen." },
        ],
      },
    ],
    example: [],
    watch: "Stored letters and functions stay. Edit > Clear All Variables empties those too.",
  },
  {
    id: "fraction-template",
    title: "A stacked fraction",
    when: "Type a fraction the way it's written, top over bottom",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["fraction", "template", "stacked", "numerator", "denominator", "divide", "divided by"],
    ways: [
      {
        label: "The template",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "a/b", say: "This puts a fraction with two empty boxes on the line." },
          { kind: "type", text: "3", say: "Type the top." },
          { kind: "body", key: "Down" },
          { kind: "type", text: "4", say: "Type the bottom." },
          { kind: "body", key: "Right", say: "Right steps out of the fraction." },
          { kind: "type", text: "+1/6" },
          { kind: "body", key: "EXE" },
        ],
      },
      { label: "Typed on one line", steps: [{ kind: "type", text: "(a+b)/(c+d)", say: "Brackets keep the whole top and the whole bottom together." }] },
    ],
    example: [{ input: "3/4+1/6", output: "11/12" }],
    watch: "Typed on one line, 1/2x is (1/2)·x. Bracket the bottom, or use the template.",
  },
  {
    id: "switch-application",
    title: "Open another application, and get back to Main",
    when: "You need Graph & Table or Statistics, then your working again",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["menu", "applications", "open graph", "open main", "go back", "return", "launcher", "app", "icons", "home", "switch"],
    ways: [
      {
        label: "Open Graph & Table, then come back",
        steps: [
          { kind: "launch", app: "graph", say: "The Menu icon shows a tile for each application." },
          { kind: "body", key: "Main", say: "The Main icon on the panel under the screen takes you back to your working." },
        ],
      },
      { label: "Open Statistics", steps: [{ kind: "launch", app: "statistics", say: "Financial and Sequence are tiles in the same place." }] },
    ],
    example: [],
    watch: "Main keeps its lines while you are away. Menu opens the tiles again.",
  },
  {
    id: "interactive-or-action",
    title: "Action menu or Interactive menu",
    when: "A command is on both menus, and you don't know which to use",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["interactive", "action", "menu", "select", "highlight", "drag", "command", "which menu", "transformation", "simplify"],
    ways: [
      {
        label: "Interactive: select, then choose",
        steps: [
          { kind: "type", text: "(x^2-1)/(x-1)" },
          { kind: "select", say: "Drag across the line so it is highlighted." },
          { kind: "menu", app: "main", title: "Interactive", path: ["Transformation", "simplify"], say: "It wraps the selection in simplify. A command that needs more asks in a box." },
        ],
      },
      {
        label: "Action: choose, then type",
        steps: [
          { kind: "menu", app: "main", title: "Action", path: ["Transformation", "simplify"], say: "It types simplify and a bracket at the cursor." },
          { kind: "type", text: "(x^2-1)/(x-1))" },
          { kind: "body", key: "EXE" },
        ],
      },
    ],
    syntax: "simplify(expression)",
    example: [{ input: "simplify((x^2-1)/(x-1))", output: "x+1" }],
    watch: "Interactive works on what is highlighted, so select the line first.",
  },
  {
    id: "copy-paste",
    title: "Copy and paste part of a line",
    when: "You want the same expression again without retyping it",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["copy", "paste", "cut", "duplicate", "retype", "again", "select", "drag", "clipboard"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "type", text: "x^2-4" },
          { kind: "select", say: "Drag across what you want to copy." },
          { kind: "key", tab: "Math1", key: "copy" },
          { kind: "body", key: "Right" },
          { kind: "type", text: "+" },
          { kind: "key", tab: "Math1", key: "paste", say: "It pastes at the cursor." },
        ],
      },
    ],
    example: [],
    watch: "Typing over a selection replaces it. Tap away from it first.",
  },
  {
    id: "edit-earlier-line",
    title: "Change an earlier line and recalculate",
    when: "A value changed and you want the lines below to update",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["edit", "earlier line", "history", "scroll", "change a number", "recalculate", "go back", "previous line", "up arrow", "fix a typo"],
    ways: [
      {
        steps: [
          { kind: "type", text: "4⇒a\na^2" },
          { kind: "body", key: "EXE" },
          { kind: "body", key: "Up", say: "Up moves back through your earlier lines. Drag the stylus there if you prefer." },
        ],
      },
    ],
    example: [],
    watch: "Pressing EXE on an earlier line recalculates every line below it too.",
  },
  {
    id: "two-windows",
    title: "Two windows: swap and full screen",
    when: "Working and graph together, or one of them too small",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["resize", "swap", "two windows", "split screen", "graph window", "full screen", "bigger", "half screen", "close window"],
    ways: [
      {
        steps: [
          { kind: "toolbar", app: "main", button: "tb-graph", say: "A graph window opens in the lower half." },
          { kind: "body", key: "Swap", say: "Swap puts the upper and lower windows the other way round. Press it again to put them back." },
          { kind: "body", key: "Resize", say: "Resize makes the window you last tapped fill the screen. Press Resize again to show both." },
        ],
      },
    ],
    example: [],
    watch: "The menu bar belongs to the window with the blue border. Tap a window first.",
  },
  {
    id: "wide-answer",
    title: "See a long answer in full",
    when: "An answer runs off the right edge with an arrow",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["long answer", "cut off", "truncated", "arrow", "runs off", "scroll", "wide", "landscape", "rotate", "can't see the whole answer"],
    ways: [{ steps: [{ kind: "body", key: "Rotate", say: "Landscape gives the lines more width." }] }],
    example: [],
    watch: "The arrow at the end of an answer scrolls it a step. Rotate shows more at once.",
  },
  {
    id: "basic-format",
    title: "Basic Format settings",
    when: "A setting is wrong: angles, decimals, complex answers",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["settings", "basic format", "gear", "number format", "angle", "complex format", "decimal calculation", "assistant", "variable is real", "default", "reset settings"],
    ways: [{ steps: [{ kind: "menu", app: "main", title: "gear", path: ["Basic Format"] }, { kind: "dialog", title: "Basic Format", fields: [], button: "Set" }] }],
    example: [],
    watch: "Alg, Standard, Real and Rad in the status bar come from here. Check them before a question.",
  },
  {
    id: "power-template",
    title: "Type a power",
    when: "x to the power of something, or a power of a bracket",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["power", "exponent", "index", "indices", "squared", "cubed", "raised", "superscript", "caret", "to the power"],
    ways: [
      {
        label: "The template",
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "type", text: "2" },
          { kind: "key", tab: "Math1", key: "□ⁿ", say: "This puts a small box up and to the right of the 2." },
          { kind: "type", text: "10" },
          { kind: "body", key: "Right", say: "Right steps back down onto the line." },
          { kind: "body", key: "EXE" },
        ],
      },
      { label: "The x² key", steps: [{ kind: "body", key: "Keyboard" }, { kind: "type", text: "x" }, { kind: "key", tab: "Math1", key: "x²" }] },
    ],
    example: [{ input: "2^10", output: "1024" }],
    watch: "Anything you type after the exponent stays in the exponent until you step out.",
  },
  {
    id: "root-template",
    title: "Square roots and nth roots",
    when: "√ of something, or a cube root",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["square root", "root", "sqrt", "cube root", "nth root", "surd", "radical"],
    ways: [
      {
        steps: [
          { kind: "body", key: "Keyboard" },
          { kind: "key", tab: "Math1", key: "√", say: "This puts a root sign with a box under it on the line." },
          { kind: "type", text: "8" },
          { kind: "body", key: "Right", say: "Right steps out from under the root." },
          { kind: "body", key: "EXE" },
        ],
      },
      { label: "Cube and higher roots", steps: [{ kind: "body", key: "Keyboard" }, { kind: "key", tab: "Math1", key: "ⁿ√", say: "Fill the small box with the root first, then the box under the sign." }] },
    ],
    example: [{ input: "√(8)", output: "2·√(2)" }],
    watch: "The sign covers only what is under it. Step out before you type more.",
  },
  {
    id: "keyboard-shortcuts",
    title: "Keyboard shortcuts",
    when: "You'd rather type than tap the screen",
    group: "basics",
    subjects: ["methods", "specialist", "general"],
    words: ["keyboard", "shortcut", "shortcuts", "hotkey", "hotkeys", "keys", "typing", "type", "ctrl", "control", "shift", "computer", "laptop", "mouse", "scroll", "wheel", "select", "drag", "without clicking"],
    owns: ["shortcut", "shortcuts", "hotkeys"],
    ways: [],
    example: [],
    shortcuts: [
      {
        title: "Typing",
        rows: [
          { keys: ["A", "7", "+", "("], does: "Types it. No click needed once the page is open" },
          { keys: ["^"], does: "Power" },
          { keys: ["/"], does: "Divide, the ÷ key" },
          { keys: ["*"], does: "Multiply, the × key" },
          { keys: ["Ctrl", "/"], does: "Fraction template" },
          { keys: ["Enter"], does: "EXE. In a dialog, its first button" },
          { keys: ["Backspace"], does: "Delete behind the cursor" },
          { keys: ["Delete"], does: "Delete ahead of the cursor" },
        ],
      },
      {
        title: "Moving and selecting",
        rows: [
          { keys: ["←", "→"], does: "Move the cursor, in and out of fractions and powers" },
          { keys: ["↑", "↓"], does: "Up and down a fraction or matrix, then through earlier entries and answers" },
          { keys: ["Home", "End"], does: "Start or end of the line" },
          { keys: ["Tab"], does: "Next box in a template" },
          { keys: ["Shift", "←"], does: "Select, one step at a time (→ too)" },
          { keys: ["Shift", "Home"], does: "Select to the start (End for the end)" },
          { keys: ["Ctrl", "A"], does: "Select the whole line" },
        ],
      },
      {
        title: "Copy, paste and undo",
        rows: [
          { keys: ["Ctrl", "C"], does: "Copy the selection, else the selected answer, else the line" },
          { keys: ["Ctrl", "X"], does: "Cut the selection or the line" },
          { keys: ["Ctrl", "V"], does: "Paste, from here or from another page" },
          { keys: ["Ctrl", "Z"], does: "Undo" },
          { keys: ["Ctrl", "Shift", "Z"], does: "Redo (Ctrl Y too)" },
        ],
      },
      {
        title: "Menus and dialogs",
        rows: [
          { keys: ["↑", "↓"], does: "Move down a menu or list" },
          { keys: ["→", "←"], does: "Open a submenu, close it" },
          { keys: ["Enter"], does: "Pick the lit row" },
          { keys: ["Tab"], does: "Next field in a dialog (Shift Tab for the last)" },
          { keys: ["Esc"], does: "Close the top menu, list or dialog" },
        ],
      },
      {
        title: "Mouse and touch",
        rows: [
          { keys: ["Click"], does: "Put the cursor there, even inside a fraction or power" },
          { keys: ["Drag"], does: "Select part of a line" },
          { keys: ["Double-click"], does: "Select the whole line" },
          { keys: ["Click an entry"], does: "Edit that line again" },
          { keys: ["Click an answer"], does: "Select it for the Interactive menu or Ctrl C" },
          { keys: ["Wheel"], does: "Scroll the history, a list or a table. A drag does too" },
        ],
      },
    ],
    watch: "On a Mac, ⌘ does what Ctrl does here.",
  },
];
