// node --test "tests/web/*.test.mjs"
import assert from "node:assert/strict";
import { test } from "node:test";
import { CYCLE, PROMPT, RANDOM, changeType, hint, isMissing, moveRow, newRow, placePrompt, stepCycles, toLibrary } from "../../web/style_stack.js";

// Number-like names would come first in a plain JS object; pairs keep the file order.
const library = toLibrary({
  Era: [["1920s", "1920s photo"], ["1900", "1900 photo"]],
  Lighting: [["Soft", "soft light"], ["Neon", "neon {pink|blue} glow"]],
});

test("toLibrary keeps the file order", () => {
  assert.deepEqual([...library.Era.keys()], ["1920s", "1900"]);
});

test("a new row takes the first type not in the stack yet", () => {
  assert.deepEqual(newRow(library, [{ type: PROMPT }]), { type: "Era", style: "1920s" });
  assert.deepEqual(newRow(library, [{ type: "Era", style: "1900" }]), { type: "Lighting", style: "Soft" });
  assert.deepEqual(newRow(library, [{ type: "Era" }, { type: "Lighting" }]), { type: "Era", style: "1920s" });
});

test("changing the type keeps random and cycle, and resets the cycle position", () => {
  assert.deepEqual(changeType(library, { type: "Era", style: "1900" }, "Lighting"), { type: "Lighting", style: "Soft" });
  assert.deepEqual(changeType(library, { type: "Era", style: RANDOM }, "Lighting"), { type: "Lighting", style: RANDOM });
  assert.deepEqual(changeType(library, { type: "Era", style: CYCLE, index: 3 }, "Lighting"), { type: "Lighting", style: CYCLE });
});

test("moveRow swaps neighbours and stops at the ends", () => {
  const rows = ["a", "b", "c"];
  assert.deepEqual(moveRow(rows, 0, 1), ["b", "a", "c"]);
  assert.deepEqual(moveRow(rows, 2, -1), ["a", "c", "b"]);
  assert.equal(moveRow(rows, 0, -1), rows);
  assert.equal(moveRow(rows, 2, 1), rows);
  assert.deepEqual(rows, ["a", "b", "c"]);
});

test("moveRow moves a dragged row several places", () => {
  const rows = ["a", "b", "c", "d"];
  assert.deepEqual(moveRow(rows, 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moveRow(rows, 3, -3), ["d", "a", "b", "c"]);
  assert.equal(moveRow(rows, 1, 0), rows);
  // Dropped past a pinned prompt, it lands next to it.
  const prompt = { type: PROMPT, pin: "top" };
  assert.deepEqual(moveRow([prompt, "a", "b"], 2, -2), [prompt, "b", "a"]);
});

test("a pinned prompt goes back to the top or bottom and nothing moves past it", () => {
  const a = { type: "Era", style: "1900" }, b = { type: "Lighting", style: "Soft" };
  assert.deepEqual(placePrompt([a, { type: PROMPT, pin: "top" }, b]), [{ type: PROMPT, pin: "top" }, a, b]);
  assert.deepEqual(placePrompt([a, { type: PROMPT, pin: "bottom" }, b]), [a, b, { type: PROMPT, pin: "bottom" }]);
  const free = [a, { type: PROMPT }, b];
  assert.equal(placePrompt(free), free);

  const pinned = [{ type: PROMPT, pin: "top" }, a, b];
  assert.equal(moveRow(pinned, 0, 1), pinned); // the prompt itself
  assert.equal(moveRow(pinned, 1, -1), pinned); // a row past it
  assert.deepEqual(moveRow(pinned, 1, 1), [{ type: PROMPT, pin: "top" }, b, a]);
});

test("hint shows what the row adds", () => {
  assert.equal(hint(library, { type: "Lighting", style: "Neon" }), "neon {pink|blue} glow");
  assert.equal(hint(library, { type: "Lighting", style: RANDOM }), "A random Lighting style, picked by the seed.");
  assert.equal(hint(library, { type: "Era", style: CYCLE }), "Next run: 1/2 1920s: 1920s photo");
  assert.equal(hint(library, { type: "Era", style: CYCLE, index: 3 }), "Next run: 2/2 1900: 1900 photo");
  assert.equal(hint(library, { type: "Gone", style: "x" }), '"Gone" is not in the style library.');
  assert.equal(hint(library, { type: "Era", style: "Gone" }), '"Gone" is not in Era.');
});

test("isMissing flags rows whose type or style left the library", () => {
  assert.equal(isMissing(library, { type: "Era", style: "1900" }), false);
  assert.equal(isMissing(library, { type: "Era", style: RANDOM }), false);
  assert.equal(isMissing(library, { type: "Era", style: CYCLE, index: 9 }), false);
  assert.equal(isMissing(library, { type: "Camera angle", style: "Low angle" }), true);
  assert.equal(isMissing(library, { type: "Camera angle", style: RANDOM }), true);
  assert.equal(isMissing(library, { type: "Era", style: "Gone" }), true);
  // Switched off, it is skipped at run time, so nothing would fail.
  assert.equal(isMissing(library, { type: "Camera angle", style: "Low angle", off: true }), false);
});

test("rows switched off don't cycle", () => {
  assert.deepEqual(stepCycles([{ type: "Era", style: CYCLE, index: 2, off: true }]), [{ type: "Era", style: CYCLE, index: 2, off: true }]);
});

test("stepCycles moves only the cycle rows on", () => {
  const rows = [{ type: PROMPT }, { type: "Era", style: CYCLE }, { type: "Lighting", style: CYCLE, index: 4 }, { type: "Era", style: "1900" }];
  assert.deepEqual(stepCycles(rows), [
    { type: PROMPT }, { type: "Era", style: CYCLE, index: 1 }, { type: "Lighting", style: CYCLE, index: 5 }, { type: "Era", style: "1900" },
  ]);
});
