// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 the Axiom contributors (https://github.com/notnooob/axiom), from which this file was taken.
// Changes Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
import { calculatorMenu } from "../menus/calculator-menu";
import { app, ins, na, off, sub, type Menu, type MenuAction, type MenuItem, type WizardField } from "../menus/types";

/** Where a dialog's list fields start: the selected column on x, the next one on y. */
const X_FIELDS = new Set(["X List:", "X1 List:", "List:", "List 1:"]);
const Y_FIELDS = new Set(["Y List:"]);

type Dialog = Extract<MenuAction, { kind: "wizard" }>;

/** A distribution's dialog builds a call (normCdf(…)); the procedures build a command (OneVar …). */
export const isDistribution = (build: string) => /^[\wχ²]+\(/.test(build);

/**
 * A statistics dialog as the spreadsheet runs it: its list fields start on
 * the selected column (and the next for y). A distribution goes into the
 * selected cell as a formula (lists:dist:…). A procedure asks for a 1st
 * Result Column too, the column after the selected one, and fills that
 * column with the results' names and the next with their values
 * (lists:stat:…).
 */
function forListsDialog(d: Dialog, x: string, y: string, result: string): Dialog {
  const fields = d.fields.map((f): WizardField => (X_FIELDS.has(f.label) ? { ...f, value: x } : Y_FIELDS.has(f.label) ? { ...f, value: y } : f));
  if (isDistribution(d.build)) return { ...d, fields, build: `lists:dist:${d.build}` };
  return { ...d, fields: [...fields, { label: "1st Result Column:", value: result }], build: `lists:stat:{${fields.length}}:${d.build}` };
}

/**
 * One of the Calculator's statistics items as the spreadsheet runs it.
 * Items that only paste text keep their place, greyed, so the keys still
 * line up.
 */
function forLists(item: MenuItem, x: string, y: string, result: string): MenuItem {
  const keep = item.rule ? { rule: true } : {};
  if (item.items) return { ...sub(item.label, item.items.map((i) => forLists(i, x, y, result))), ...keep };
  const a = item.action;
  if (a?.kind !== "wizard") return { ...off(item.label), ...keep };
  return { ...item, action: forListsDialog(a, x, y, result) };
}

/** The Calculator's Statistics submenu of that name: the spreadsheet offers the same dialogs. */
function calculatorStats(label: string): MenuItem[] {
  const statistics = calculatorMenu.find((i) => i.label === "Statistics")?.items ?? [];
  return statistics.find((i) => i.label === label)?.items ?? [];
}

/** What the menu needs to know about the page beyond the selection. */
export type ListsMenuInfo = {
  /** A cell is being edited: the handheld greys what can't act then. */
  editing?: boolean;
  /** A whole column or row picked (Actions ▸ Select): Sort and the Delete items work on a picked one. */
  picked?: "row" | "col";
};

/**
 * The menu key on a spreadsheet page, laid out as the handheld's. The
 * statistics are the Calculator's, starting on the selected column (and the
 * next one for two-variable work): its name, or a[] for an unnamed column A.
 * `prefix` goes in front of a command Data pastes: "=" when it starts a
 * cell, nothing when the cell is being edited or the formula row adds its
 * own.
 *
 * Greyed with no reason given: not built here yet (the function table, the
 * plots that need a Data & Statistics page, column colours).
 */
export function listsMenu(x: string, y: string, prefix = "=", result = "", info: ListsMenuInfo = {}): Menu {
  const wiz = (label: string, title: string, fields: WizardField[], build: string): MenuItem => ({
    label,
    action: { kind: "wizard" as const, title, fields, build },
  });
  const stats = (items: MenuItem[]) => items.map((i) => forLists(i, x, y, result));
  const cmd = (label: string, text: string) => ins(label, `${prefix}${text}`);
  const ed = info.editing;
  const notEditing = (item: MenuItem): MenuItem => (ed ? na(item.label, "finish editing the cell first") : item);
  const onColumn = (item: MenuItem): MenuItem => (info.picked === "col" ? item : na(item.label, "pick the column first: Actions ▸ Select ▸ Select Column"));
  const onRow = (item: MenuItem): MenuItem => (info.picked === "row" ? item : na(item.label, "pick the row first: Actions ▸ Select ▸ Select Row"));
  return [
    sub("Actions", [
      notEditing(app("Move Column", "listsMove")),
      sub(
        "Resize",
        [app("Resize Column Width", "listsResize"), app("Maximize Column Width", "listsMaxWidth"), app("Minimize Column Width", "listsMinWidth"), app("Resize Row Height", "listsRowResize")].map(notEditing),
      ),
      sub("Select", [
        notEditing(app("Select Row", "listsPickRow")),
        notEditing(app("Select Column", "listsPickCol")),
        ed ? app("Select Formula Range", "listsRange") : na("Select Formula Range", "start editing a formula first"),
      ]),
      // One field and no label: a cell such as b5.
      wiz("Go To", "Go To", [{ label: "" }], "lists:goto:{0}"),
      app("Recalculate", "listsRecalc"),
      // Sort takes a picked column: greyed on a single cell.
      onColumn(wiz("Sort", "Sort", [{ label: "Order:", value: "Ascending", options: ["Ascending", "Descending"] }], "lists:sort:{0}")),
    ]),
    sub("Insert", [
      ...[app("Insert Cell", "listsInsertCell"), app("Insert Row", "listsInsertRow"), app("Insert Column", "listsInsertColumn")].map(notEditing),
      // On the handheld these are in the picked row's or column's own menu; they are here so they can be reached.
      { ...notEditing(app("Delete Cell", "listsDeleteCell")), rule: true },
      onRow(app("Delete Row", "listsDeleteRow")),
      onColumn(app("Delete Column", "listsDeleteColumn")),
    ]),
    sub("Data", [
      wiz(
        "Generate Sequence",
        "Sequence",
        // A rule in n (n^2), or a recurrence relation in u(n-1), which needs its first term or terms.
        [
          { label: "Formula: u(n)=", value: "", hint: "u(n-1)*1.05+100" },
          { label: "Initial Terms:", value: "", hint: "1000" },
          { label: "n0:", value: "1" },
          { label: "nMax:", value: "10" },
        ],
        "lists:seq:{0}:{1}:{2}:{3}",
      ),
      // There's nothing to capture from in a browser.
      sub("Data Capture", [off("Automatic"), off("Manual")]),
      notEditing(app("Fill", "listsFill")),
      notEditing(app("Clear Data", "listsClearColumn")),
      sub("Random", [cmd("Number", "rand("), cmd("Integer", "randInt("), cmd("Binomial", "randBin("), cmd("Normal", "randNorm("), cmd("Sample", "randSamp(")]),
      sub("List Math", [
        cmd("Minimum", "min("),
        cmd("Maximum", "max("),
        cmd("Mean", "mean("),
        cmd("Median", "median("),
        cmd("Sum of Elements", "sum("),
        cmd("Product of Elements", "product("),
        cmd("Sample Standard Deviation", "stDevSamp("),
        cmd("Sample Variance", "varSamp("),
        cmd("Population Standard Deviation", "stDevPop("),
        cmd("Population Variance", "varPop("),
      ]),
      sub("List Operations", [
        cmd("Cumulative Sum List", "cumulativeSum("),
        cmd("Difference List", "ΔList("),
        cmd("Augment", "augment("),
        na("Convert Matrix to List", "a cell can't hold a matrix"),
        cmd("Left", "left("),
        cmd("Mid", "mid("),
        cmd("Right", "right("),
      ]),
      off("Summary Plot"),
      off("Quick Graph"),
    ]),
    sub("Statistics", [
      // The spreadsheet's list stops before Correlation Matrix, which is the Calculator's alone.
      sub("Stat Calculations", stats(calculatorStats("Stat Calculations").filter((i) => i.label !== "Correlation Matrix"))),
      sub("Distributions", stats(calculatorStats("Distributions"))),
      sub("Confidence Intervals", stats(calculatorStats("Confidence Intervals"))),
      sub("Stat Tests", stats(calculatorStats("Stat Tests"))),
    ]),
    sub("Table", [off("Switch to Table")]),
  ];
}
