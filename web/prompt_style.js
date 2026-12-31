// Prompt Style (ahx): the stack of style rows around the prompt, and the style text of the last run.

import { app } from "../../scripts/app.js";
import { CYCLE, PROMPT, RANDOM, changeType, hint, isMissing, moveRow, newRow, placePrompt, stepCycles, toLibrary } from "./style_stack.js";

// Where your prompt sits: "" = moved like any row.
const PINS = { "": "free position", top: "always at top", bottom: "always at bottom" };

// Fixed heights, so the node knows its size before the rows are on screen.
const LINE = 22; // buttons and lists
const HINT = 28; // two lines of style text under a row
const GAP = 4;
const LAST_RUN = 48; // smallest height of the last run box
const MARGIN = 4; // ComfyUI shrinks the element by this much on each side

const CSS = `
.ahx-stack { display: flex; flex-direction: column; gap: ${GAP}px; height: 100%; box-sizing: border-box;
  font: 12px sans-serif; color: var(--input-text, #ddd); }
.ahx-stack-rows { display: flex; flex-direction: column; gap: ${GAP}px; }
.ahx-stack-row { display: grid; grid-template-columns: 14px 20px 20px minmax(0, 1fr) minmax(0, 1.3fr) 26px 20px;
  grid-template-rows: ${LINE}px ${HINT}px; gap: ${GAP}px 3px; }
.ahx-stack-row.ahx-stack-prompt { grid-template-rows: ${LINE}px; }
.ahx-stack button, .ahx-stack select { box-sizing: border-box; height: ${LINE}px; min-width: 0; margin: 0; padding: 0 4px;
  font: inherit; color: inherit; background: var(--comfy-input-bg, #222);
  border: 1px solid var(--border-color, #555); border-radius: 4px; }
.ahx-stack button { padding: 0; cursor: pointer; font-size: 10px; }
.ahx-stack button.ahx-stack-add { font-size: 12px; }
.ahx-stack button:disabled { opacity: 0.3; cursor: default; }
.ahx-stack-hint { grid-column: 4 / 8; font-size: 11px; line-height: 14px; color: var(--descrip-text, #999);
  overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.ahx-stack-hint.ahx-stack-missing { color: var(--error-text, #ff6b6b); }
.ahx-stack-off select, .ahx-stack-off .ahx-stack-hint { opacity: 0.4; }
.ahx-stack-toggle { appearance: none; box-sizing: border-box; width: 26px; height: 14px; margin: auto 0; position: relative;
  border-radius: 7px; background: var(--border-color, #555); cursor: pointer; }
.ahx-stack-toggle::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px;
  border-radius: 50%; background: var(--input-text, #ddd); transition: left 0.1s; }
.ahx-stack-toggle:checked { background: var(--p-primary-color, #3b82f6); }
.ahx-stack-toggle:checked::after { left: 14px; background: #fff; }
.ahx-stack-prompt select { grid-column: 5 / 8; }
.ahx-stack button.ahx-stack-grip { border: 0; background: none; font-size: 14px; cursor: grab; touch-action: none; }
.ahx-stack button.ahx-stack-grip:disabled { cursor: default; }
.ahx-stack-dragged { opacity: 0.4; }
.ahx-stack-before { box-shadow: 0 -3px 0 -1px var(--p-primary-color, #3b82f6); }
.ahx-stack-after { box-shadow: 0 3px 0 -1px var(--p-primary-color, #3b82f6); }
.ahx-stack-label { box-sizing: border-box; line-height: ${LINE - 2}px; text-align: center;
  color: var(--descrip-text, #999); border: 1px dashed var(--border-color, #555); border-radius: 4px; }
.ahx-stack-last { flex: 1; min-height: 0; overflow: auto; white-space: pre-wrap; padding: 4px 6px; box-sizing: border-box;
  background: var(--comfy-input-bg, #222); border: 1px solid var(--border-color, #555); border-radius: 4px; }
.ahx-stack-last:empty::before { content: "The style text of the last run shows here."; color: var(--descrip-text, #999); }
`;

function el(tag, props, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const button = (textContent, title, onclick, disabled = false) => el("button", { textContent, title, onclick, disabled });

/** A dropdown list. A value no longer in the library stays listed, so the row never changes by itself. */
function select(values, current, onchange, label = (v) => v) {
  const list = el("select", { onchange: () => onchange(list.value) },
    ...(values.includes(current) ? values : [current, ...values]).map((v) => el("option", { value: v, textContent: label(v) })));
  list.value = current;
  return list;
}

function addStyleStack(node, name, spec) {
  let library = toLibrary(spec.library);
  let rows = [{ type: PROMPT }];

  const list = el("div", { className: "ahx-stack-rows" });
  const add = el("button", { className: "ahx-stack-add", textContent: "+ Add style", onclick: () => update([...rows, newRow(library, rows)], true) });
  const lastRun = el("div", { className: "ahx-stack-last", title: "The style text of the last run" });
  const root = el("div", { className: "ahx-stack" }, list, add, lastRun);
  // Keys typed in the lists must not reach ComfyUI's shortcuts (Delete would remove the node).
  root.addEventListener("keydown", (e) => e.stopPropagation());

  /** Drag row i by its grip: a line shows where it lands, the rows change on release. */
  function startDrag(e, i) {
    if (e.button !== 0) return;
    // Otherwise the node itself could be dragged.
    e.stopPropagation();
    const grip = e.currentTarget;
    const items = [...list.children];
    let moved = rows;
    grip.setPointerCapture(e.pointerId);
    items[i].classList.add("ahx-stack-dragged");
    grip.onpointermove = ({ clientY }) => {
      const above = items.filter((item, k) => {
        const { top, height } = item.getBoundingClientRect();
        return k !== i && top + height / 2 < clientY;
      });
      moved = moveRow(rows, i, above.length - i);
      const to = moved.indexOf(rows[i]);
      items.forEach((item, k) => {
        item.classList.toggle("ahx-stack-before", k === to && to < i);
        item.classList.toggle("ahx-stack-after", k === to && to > i);
      });
    };
    grip.onpointerup = () => update(moved);
    grip.onpointercancel = render;
  }

  function render() {
    const types = Object.keys(library);
    list.replaceChildren(...rows.map((row, i) => {
      const set = (changed) => update(rows.map((r, j) => (j === i ? changed : r)));
      const moves = [
        el("button", { className: "ahx-stack-grip", textContent: "⠿", title: "Drag to reorder", disabled: !!row.pin,
          onpointerdown: (e) => startDrag(e, i) }),
        button("▲", "Move up", () => update(moveRow(rows, i, -1)), moveRow(rows, i, -1) === rows),
        button("▼", "Move down", () => update(moveRow(rows, i, 1)), moveRow(rows, i, 1) === rows),
      ];
      if (row.type === PROMPT) {
        return el("div", { className: "ahx-stack-row ahx-stack-prompt" }, ...moves,
          el("div", { className: "ahx-stack-label", textContent: "your prompt" }),
          select(Object.keys(PINS), row.pin ?? "", (pin) => set(pin ? { type: PROMPT, pin } : { type: PROMPT }), (v) => PINS[v]));
      }
      const text = hint(library, row);
      // A new type or style keeps the row switched off if it was.
      const keepOff = (changed) => set(row.off ? { ...changed, off: true } : changed);
      const { off: _off, ...on } = row;
      return el("div", { className: `ahx-stack-row${row.off ? " ahx-stack-off" : ""}` }, ...moves,
        select(types, row.type, (type) => keepOff(changeType(library, row, type))),
        select([RANDOM, CYCLE, ...(library[row.type]?.keys() ?? [])], row.style, (style) => keepOff({ type: row.type, style })),
        el("input", { type: "checkbox", className: "ahx-stack-toggle", checked: !row.off,
          title: "On: added to the prompt. Off: kept here but skipped.",
          onchange: (e) => set(e.target.checked ? on : { ...row, off: true }) }),
        button("×", "Remove", () => update(rows.filter((_, j) => j !== i), true)),
        el("div", { className: `ahx-stack-hint${isMissing(library, row) ? " ahx-stack-missing" : ""}`, textContent: text, title: text }));
    }));
    add.disabled = !types.length;
  }

  function update(next, resize = false) {
    rows = placePrompt(next);
    render();
    if (resize) node.setSize([node.size[0], node.computeSize([...node.size])[1]]);
    node.setDirtyCanvas(true, true);
  }

  const widget = node.addDOMWidget(name, "ahx_style_stack", root, {
    socketless: true, // the rows can't come from a link
    hideOnZoom: false,
    margin: MARGIN,
    getValue: () => rows,
    setValue: (value) => {
      if (Array.isArray(value)) rows = value;
      render();
    },
    getMinHeight: () =>
      2 * MARGIN + rows.reduce((h, r) => h + LINE + GAP + (r.type === PROMPT ? 0 : HINT + GAP), 0) + LINE + GAP + LAST_RUN,
  });
  // Runs once the prompt has been queued with the current rows.
  widget.afterQueued = () => {
    if (rows.some((r) => r.style === CYCLE)) update(stepCycles(rows));
  };

  const onExecuted = node.onExecuted;
  node.onExecuted = function (output) {
    onExecuted?.apply(this, arguments);
    lastRun.textContent = output?.text?.[0] ?? "";
  };
  // ComfyUI calls this on every node when node definitions are refreshed (R): style files may have changed.
  const refresh = node.refreshComboInNode;
  node.refreshComboInNode = function (defs) {
    refresh?.apply(this, arguments);
    const fresh = defs[this.type]?.input?.required?.[name]?.[1];
    if (fresh) {
      library = toLibrary(fresh.library);
      render();
    }
  };

  render();
  return widget;
}

document.head.append(el("style", { textContent: CSS }));

app.registerExtension({
  name: "ahx.prompt_style",
  getCustomWidgets: () => ({
    AHX_STYLE_STACK: (node, name, [, spec]) => ({ widget: addStyleStack(node, name, spec), minWidth: 360 }),
  }),
});
