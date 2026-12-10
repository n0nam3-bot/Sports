import { test } from "node:test";
import assert from "node:assert/strict";
import { selectSpreadTargets } from "../src/lib/espn";

test("injury lookup cap is spread across the full slate, not earliest-games only", () => {
  const games = Array.from({ length: 100 }, (_, i) => `game-${i + 1}`);
  const selected = selectSpreadTargets(games, 10);
  assert.equal(selected.length, 10);
  assert.equal(selected[0], "game-1");
  assert.equal(selected[selected.length - 1], "game-100");
  assert.ok(selected[4].startsWith("game-"));
  assert.ok(Number(selected[4].slice(5)) > 40 && Number(selected[4].slice(5)) < 60);
});

test("injury lookup selection handles empty, unlimited and single-slot caps", () => {
  assert.deepEqual(selectSpreadTargets([], 10), []);
  assert.deepEqual(selectSpreadTargets([1, 2, 3], 10), [1, 2, 3]);
  assert.deepEqual(selectSpreadTargets([1, 2, 3, 4, 5], 1), [3]);
  assert.deepEqual(selectSpreadTargets([1, 2, 3], 0), []);
});
