import test from "node:test";
import assert from "node:assert/strict";
import {
  effectiveness, describeEffectiveness, resetChecklistIfNewDay,
  validateState, createInitialState
} from "../domain.js";

test("calculates strong, weak, neutral, and immune type matchups", () => {
  assert.equal(effectiveness("water", ["fire"]), 2);
  assert.equal(effectiveness("fire", ["water"]), 0.5);
  assert.equal(effectiveness("electric", ["water"]), 2);
  assert.equal(effectiveness("electric", ["ground"]), 0);
  assert.equal(effectiveness("normal", ["water"]), 1);
  assert.equal(describeEffectiveness(effectiveness("ice", ["dragon", "flying"])).title, "Super efetivo");
  assert.equal(effectiveness("ice", ["dragon", "flying"]), 4);
});

test("rejects unknown types rather than returning a misleading result", () => {
  assert.throws(() => effectiveness("plasma", ["water"]), TypeError);
  assert.throws(() => effectiveness("fire", []), TypeError);
});

test("resets task completion only when the date changes", () => {
  const initial = createInitialState("2026-12-29");
  initial.tasks[0].done = true;
  assert.equal(resetChecklistIfNewDay(initial, "2026-12-29"), initial);
  const nextDay = resetChecklistIfNewDay(initial, "2026-12-30");
  assert.equal(nextDay.checklistDate, "2026-12-30");
  assert.ok(nextDay.tasks.every(task => !task.done));
  assert.equal(initial.tasks[0].done, true);
});

test("validates imported team size and resets stale imported daily tasks", () => {
  const state = createInitialState("2026-12-28");
  state.tasks[0].done = true;
  const imported = validateState(state, "2026-12-29");
  assert.equal(imported.tasks[0].done, false);
  assert.equal(imported.checklistDate, "2026-12-29");
  assert.throws(() => validateState({ ...state, roster: Array(7).fill(state.roster[0]) }), /formato esperado/);
});